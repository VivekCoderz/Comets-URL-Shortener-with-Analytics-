import { audit } from "@/lib/audit";
import { z } from "zod";
import { hashPassword } from "@/lib/auth";
import { generateCode } from "@/lib/codeGen";
import { connectDB } from "@/lib/db";
import { hostnameSchema } from "@/lib/domains";
import { apiError } from "@/lib/errors";
import { deleteLinkCache } from "@/lib/linkCache";
import { publicLink } from "@/lib/links";
import { getHitsForLinks, getStatus } from "@/lib/linkStatus";
import { getDailyQuota } from "@/lib/quota";
import { giveBackDailyLink, rateLimitHeaders, takeDailyLink } from "@/lib/rateLimit";
import { riskFields } from "@/lib/riskScore";
import { checkUrlSafety, UNSAFE_URL_MESSAGE } from "@/lib/safeBrowsing";
import { lastIstDays, summarizeStats } from "@/lib/stats";
import { secondsUntilIstMidnight } from "@/lib/time";
import {
  aliasSchema,
  expiresAtSchema,
  firstIssue,
  linkPasswordSchema,
  listLinksQuerySchema,
  longUrlSchema,
  maxClicksSchema,
} from "@/lib/validators";
import { DailyStatModel } from "@/models/DailyStat";
import { DomainModel } from "@/models/Domain";
import { LinkModel } from "@/models/Link";

// The link "service": the work behind creating, listing and reading analytics
// of links. Shared by the dashboard routes (/api/links, JWT cookie) and the
// public API (/api/v1/links, API key, PRD FR-12), so both follow exactly the
// same rules: validation, Safe Browsing, daily limit, alias clash, etc.
// The routes only decide WHO is asking (cookie or API key) and call these.

// ---- Create ------------------------------------------------------------------

// CMT-12 added longUrl; CMT-15 adds alias (FR-04) and forceNew (FR-04b);
// CMT-32 adds expiresAt and maxClicks (FR-08); title is optional (PRD 8.2).
export const createLinkSchema = z.object({
  longUrl: longUrlSchema,
  alias: aliasSchema.optional(),
  title: z.string().trim().max(100, "Title must be at most 100 characters").optional(),
  password: linkPasswordSchema,
  forceNew: z.boolean({ error: "forceNew must be true or false" }).optional(),
  expiresAt: expiresAtSchema.optional(),
  maxClicks: maxClicksSchema.optional(),
  // One of the user's own active custom domains (lib/domains.js).
  domain: hostnameSchema.optional(),
});

// Picks the error code for a failed body: the alias rules set their own code
// (INVALID_ALIAS or RESERVED_ALIAS) in `params.apiCode`.
function createErrorCode(error) {
  const issue = error.issues[0];
  if (issue?.path[0] === "longUrl") return "INVALID_URL";
  if (issue?.path[0] === "alias") return issue.params?.apiCode ?? "INVALID_ALIAS";
  return "VALIDATION_ERROR";
}

// How many new codes we try before giving up (PRD business rule 7.1).
const MAX_TRIES = 5;

function dailyLimitMessage(user, limit) {
  return user
    ? `You have used all ${limit} links for today. You can create more after midnight (India time).`
    : `Guests can create ${limit} links a day. Log in for more, or try again after midnight (India time).`;
}

// 429 with the standard rate-limit headers, so API clients know when to retry.
function dailyLimitResponse(user, limit, reset) {
  const res = apiError("DAILY_LIMIT_REACHED", dailyLimitMessage(user, limit), 429);
  res.headers.set("X-RateLimit-Limit", String(limit));
  res.headers.set("X-RateLimit-Remaining", "0");
  res.headers.set("X-RateLimit-Reset", String(reset));
  res.headers.set("Retry-After", String(Math.max(1, reset - Math.floor(Date.now() / 1000))));
  return res;
}

// Creates a link and returns the HTTP Response.
//   body     the parsed JSON body (not yet validated)
//   user     the logged-in user, or null for a guest
//   apiKey   the ApiKey document when called from /api/v1 (createdVia "api")
//   guestKey for a guest: hash of their browser's secret (lib/guestLinks.js)
//   ip       the client IP, for the guest daily limit
//   request  the incoming Request, only so the activity log can note the
//            device (IP hash and browser) of "link.created"
//
//   → 201 { link }                       new link (link.shortUrl is the short link)
//   → 200 { duplicate: true, existing }  logged-in user already shortened this URL
//   → 400 INVALID_URL / INVALID_ALIAS / RESERVED_ALIAS / VALIDATION_ERROR
//   → 401 UNAUTHORIZED                   a guest sent expiresAt, maxClicks or password
//   → 400 DOMAIN_NOT_READY               domain isn't one of the user's active custom domains
//   → 409 ALIAS_TAKEN                    someone already has this alias
//   → 422 UNSAFE_URL                     Safe Browsing or our blocklist flagged the URL
//   → 429 DAILY_LIMIT_REACHED            today's links are used up, with X-RateLimit-* headers
export async function createLink({ body, user, apiKey = null, guestKey = null, ip, request = null }) {
  const parsed = createLinkSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(createErrorCode(parsed.error), firstIssue(parsed.error), 400);
  }
  // `alias` is already lower-cased by aliasSchema, so /Geeta-Fest = /geeta-fest.
  const { longUrl, alias, title, password, forceNew, expiresAt, maxClicks, domain } = parsed.data;

  // Expiry and click limits are for logged-in users only (team decision, CMT-32).
  if (!user && (expiresAt !== undefined || maxClicks !== undefined)) {
    return apiError("UNAUTHORIZED", "Log in to set an expiry date or click limit", 401);
  }

  await connectDB();

  // A custom domain must be the user's own and already working (status
  // "active"), otherwise the short link they share would not open.
  if (domain !== undefined) {
    const owned = user ? await DomainModel.exists({ userId: user._id, hostname: domain, status: "active" }) : null;
    if (!owned) {
      return apiError("DOMAIN_NOT_READY", "Pick one of your custom domains that is set up (Domains page).", 400);
    }
  }

  // FR-04b: a logged-in user shortening a URL they already shortened gets
  // their existing link back, so the app can ask "use existing or create new?".
  // Only their own, non-deleted links count. Guests are never checked, and
  // neither are API clients: a program asked for a new link, so it gets one.
  // forceNew: true means the user picked "create new", so we skip this.
  if (user && !apiKey && forceNew !== true) {
    const existing = await LinkModel.findOne({ userId: user._id, longUrl, isDeleted: false })
      .select("+passwordHash") // for hasPassword in publicLink() (CMT-44)
      .sort({ createdAt: -1 }); // if there are several, show the newest
    if (existing) {
      // A URL flagged since then still gets 422, as before. The answer is
      // cached in Redis for 6 hours, so repeating this costs no Google quota.
      if ((await checkUrlSafety(longUrl)) === "unsafe") {
        return apiError("UNSAFE_URL", UNSAFE_URL_MESSAGE, 422);
      }
      return Response.json({ duplicate: true, existing: publicLink(existing) }, { status: 200 });
    }
  }

  // Daily limit for logged-in users (CMT-44): count today's links in MongoDB,
  // so deleted links still count. Checked after the duplicate check, because
  // "use existing link" creates nothing.
  if (user) {
    const quota = await getDailyQuota(user);
    if (quota.remaining <= 0) {
      const reset = Math.floor(Date.now() / 1000) + secondsUntilIstMidnight(new Date());
      return dailyLimitResponse(user, quota.limit, reset);
    }
  }

  // Hard daily limit (CMT-43): an atomic Redis counter, for users AND guests.
  // The MongoDB count above can be passed by two requests at the same moment;
  // this one stays exact even when 60 requests arrive at once (PRD test T11).
  // It is taken BEFORE the Safe Browsing lookup and the password hash, so
  // someone over the limit can't make us spend Google quota or CPU (security fix).
  const taken = await takeDailyLink(
    user ? { userId: String(user._id), limit: user.dailyLinkLimit } : { ip },
  );
  if (!taken.ok) return dailyLimitResponse(user, taken.limit, taken.reset);

  // From here on, every answer that creates no link gives the allowance back
  // (unsafe URL, alias taken, no free code, unexpected error).
  let result;
  try {
    result = await saveNewLink({ longUrl, alias, title, password, expiresAt, maxClicks, domain, user, apiKey, guestKey });
  } catch (error) {
    await giveBackDailyLink(taken);
    throw error;
  }
  if (!result.link) {
    await giveBackDailyLink(taken);
    return result.response;
  }

  // 201 with the rate-limit headers, so API clients see what is left today.
  // Logged-in owners get a line in their activity log (lib/audit.js).
  const { link } = result;
  if (user) await audit(user._id, "link.created", { code: link.code, via: link.createdVia }, request);
  return Response.json({ link: publicLink(link) }, { status: 201, headers: rateLimitHeaders(taken) });
}

// The expensive part of createLink(), run only after the daily allowance was
// taken: Safe Browsing, password hash and the insert.
// Returns { link } when a link was saved, otherwise { response } (an error answer).
async function saveNewLink({ longUrl, alias, title, password, expiresAt, maxClicks, domain, user, apiKey, guestKey }) {
  // Safe Browsing (CMT-52, PRD FR-13): refuse flagged URLs before anything is
  // saved. If Google can't be asked, the link is saved as "unchecked".
  const safetyStatus = await checkUrlSafety(longUrl);
  if (safetyStatus === "unsafe") return { response: apiError("UNSAFE_URL", UNSAFE_URL_MESSAGE, 422) };

  // Fields every new link gets, with or without an alias.
  // expiresAt / maxClicks stay null (= no limit) when they were not sent.
  const passwordHash = password ? await hashPassword(password) : undefined;
  const fields = {
    longUrl,
    ...(title ? { title } : {}),
    userId: user?._id ?? null,
    ...(!user && guestKey ? { guestKey } : {}),
    createdVia: apiKey ? "api" : user ? "dashboard" : "guest",
    apiKeyId: apiKey?._id ?? null,
    expiresAt: expiresAt ?? null,
    maxClicks: maxClicks ?? null,
    domain: domain ?? null,
    ...(passwordHash ? { passwordHash } : {}),
    safetyStatus,
    safetyCheckedAt: safetyStatus === "unchecked" ? null : new Date(),
    // Link Guardian score for the owner (never blocks; Safe Browsing does that).
    risk: riskFields(longUrl, safetyStatus),
  };

  // Custom alias: one try only. We don't ask "is this alias free?" first,
  // because two people could both get "yes" at the same moment. We just
  // insert, and the unique index on `code` lets exactly one of them win;
  // the other gets error 11000, which we turn into 409.
  if (alias) {
    let link;
    try {
      link = await LinkModel.create({ ...fields, code: alias, isCustomAlias: true });
    } catch (error) {
      if (error?.code === 11000 && (error.keyPattern?.code || error.keyPattern?.domain)) {
        return { response: apiError("ALIAS_TAKEN", "This alias is already taken. Please try another one.", 409) };
      }
      throw error;
    }
    // If someone opened /<alias> before it existed, the redirect cached it as
    // "not found" for 60 s. Clear that so the new link works right away.
    // Best effort: the link is already saved, so a Redis error must not fail the request.
    await deleteLinkCache(alias, domain ?? null).catch((error) =>
      console.warn(`[redis] del link:${domain ? `${domain}:` : ""}${alias} failed: ${error?.message ?? error}`),
    );
    return { link };
  }

  // No alias: make a random code and just insert it. The unique index on
  // `{ domain, code }` rejects a clash with error 11000; then we try a new code.
  for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
    try {
      return { link: await LinkModel.create({ ...fields, code: generateCode() }) };
    } catch (error) {
      // Only a clash on `{ domain, code }` is worth retrying; anything else is a real error.
      const codeClash = error?.code === 11000 && (error.keyPattern?.code || error.keyPattern?.domain);
      if (!codeClash) throw error;
    }
  }
  return {
    response: apiError("CODE_GENERATION_FAILED", "Could not create a short link. Please try again.", 500),
  };
}

// ---- List --------------------------------------------------------------------

// "a.b" → "a\.b": makes every special regex character plain text, so a search
// for "a.b" or "(" can't become a slow or broken regular expression.
export function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// MongoDB conditions for the ?status= filter on My links. They follow the
// order the redirect (app/[code]/route.js) checks things in, so each link is
// in exactly one group, the one that matches what a visitor sees:
//   unsafe   flagged by Safe Browsing → the warning page
//   paused   switched off by the owner (isActive: false) → the expired page
//   expired  the date has passed or the click limit is used up
//   active   none of the above
// The click part uses totalClicks, the count MongoDB has. The redirect counts
// in Redis, which can be up to a minute ahead (clicks are saved every minute).
export function statusCondition(status, now = new Date()) {
  const expired = [
    { expiresAt: { $ne: null, $lte: now } },
    // $expr compares two fields of the same document.
    { maxClicks: { $ne: null }, $expr: { $gte: ["$totalClicks", "$maxClicks"] } },
  ];
  const notUnsafe = { safetyStatus: { $ne: "unsafe" } };
  if (status === "unsafe") return { safetyStatus: "unsafe" };
  if (status === "paused") return { ...notUnsafe, isActive: false };
  if (status === "expired") return { ...notUnsafe, isActive: true, $or: expired };
  return { ...notUnsafe, isActive: true, $nor: expired }; // active
}

// ?sort= → MongoDB sort. _id breaks ties so pages never repeat a link.
const LIST_SORTS = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  clicks: { totalClicks: -1, _id: -1 },
};

// Lists `user`'s own links (CMT-11), with a status badge (CMT-31).
// `query` = the URL search params as a plain object:
//   page, limit, search, status, tag, sort (see listLinksQuerySchema).
// Answer: { links, page, limit, total, userTags } (userTags = every tag the
// user has used, for the tag filter).
export async function listLinks(user, query) {
  const parsed = listLinksQuerySchema.safeParse(query);
  if (!parsed.success) return apiError("VALIDATION_ERROR", firstIssue(parsed.error), 400);
  const { page, limit, search, status, tag, sort } = parsed.data;

  await connectDB();
  // Always filter by userId: user A must never see user B's links.
  // Deleted links are hidden (soft delete keeps them in the database).
  // Every query starts with userId, so MongoDB uses a { userId, … } index to
  // jump to this user's links first and only checks the rest on those.
  const owner = { userId: user._id, isDeleted: false };
  const conditions = [owner];
  if (search) {
    // Search code, title and destination (case-insensitive, escaped text).
    const pattern = new RegExp(escapeRegex(search), "i");
    conditions.push({ $or: [{ code: pattern }, { title: pattern }, { longUrl: pattern }] });
  }
  if (status) conditions.push(statusCondition(status));
  // { tags: "fest" } matches links whose tags list contains "fest" (index { userId, tags }).
  if (tag) conditions.push({ tags: tag });
  const filter = conditions.length === 1 ? owner : { $and: conditions };

  // Run the queries at the same time. The index { userId: 1, createdAt: -1 }
  // on the Link model makes "my newest links" fast.
  const [links, total, userTags] = await Promise.all([
    // +passwordHash only so publicLink() can send hasPassword (the 🔒 in the table, CMT-44).
    LinkModel.find(filter)
      .select("+passwordHash")
      .sort(LIST_SORTS[sort])
      .skip((page - 1) * limit)
      .limit(limit),
    LinkModel.countDocuments(filter),
    LinkModel.distinct("tags", owner),
  ]);

  const hits = await getHitsForLinks(links);
  const now = new Date();
  const result = links.map((link) => ({
    ...publicLink(link),
    status: getStatus(link, hits.get(link.code) ?? 0, now),
  }));

  return Response.json({ links: result, page, limit, total, userTags: userTags.sort() });
}

// ---- Analytics ---------------------------------------------------------------

// Totals, daily series and breakdowns of one link for the last `range` Indian
// days (7, 30 or 90), or for a list of days (a custom range from the dashboard).
// Reads only the DailyStat rollups, never the raw clicks, so even a year is at
// most 365 small documents (PRD section 6).
export async function linkAnalytics(linkId, range, now = new Date()) {
  const days = Array.isArray(range) ? range : lastIstDays(range, now);
  const stats = await DailyStatModel.find({
    linkId,
    day: { $gte: days[0], $lte: days[days.length - 1] },
  }).lean();
  return summarizeStats(stats, days);
}
