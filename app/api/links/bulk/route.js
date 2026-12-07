import { audit } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { bulkBodySchema } from "@/lib/bulk";
import { apiError, readJson } from "@/lib/errors";
import { createLink } from "@/lib/linkService";
import { getDailyQuota } from "@/lib/quota";
import { clientIp, fixedWindowLimit, tooManyResponse } from "@/lib/rateLimit";
import { firstIssue } from "@/lib/validators";

// POST /api/links/bulk  { items: [{ longUrl, alias? }, …] }   (logged-in users only)
//
// Shortens up to 100 links in one go. Every item goes through the SAME
// createLink() as the normal form (lib/linkService.js), so the same rules
// apply: URL rules, Safe Browsing, reserved / taken aliases, daily limit.
// Items are done one after another, so the daily limit is counted exactly.
//
//   → 200 { results, counts, quota }
//       results: [{ index, longUrl, ok, shortUrl?, code?, existing?, error? }]
//         ok: true   created, or (existing: true) you already had this URL
//         ok: false  error: { code, message }, e.g. INVALID_URL, ALIAS_TAKEN
//       counts: { total, created, existing, failed }
//       quota:  today's { limit, used, remaining } after this request
//   → 400 VALIDATION_ERROR   body is not { items: [...] } with 1–100 items
//   → 401 UNAUTHORIZED       not logged in
//   → 429 RATE_LIMITED       more than 5 bulk requests in a minute (Retry-After)

// One user may send 5 bulk requests a minute (each can hold 100 links).
const BULK_REQUESTS_PER_MINUTE = 5;

export async function POST(request) {
  const user = await getCurrentUser(); // also connects to MongoDB
  if (!user) return apiError("UNAUTHORIZED", "Please log in", 401);

  const parsed = bulkBodySchema.safeParse(await readJson(request));
  if (!parsed.success) return apiError("VALIDATION_ERROR", firstIssue(parsed.error), 400);

  const limit = await fixedWindowLimit(`rl:bulk:${user._id}`, BULK_REQUESTS_PER_MINUTE, 60);
  if (!limit.ok) {
    return tooManyResponse(
      apiError,
      limit.retryAfter,
      "Too many bulk requests. Please wait a minute and try again.",
    );
  }

  const ip = clientIp(request);
  const results = [];
  // Set once today's links run out: the remaining items are not tried.
  let dailyLimitError = null;

  for (const [index, item] of parsed.data.items.entries()) {
    const row = { index, longUrl: item.longUrl };
    if (dailyLimitError) {
      results.push({ ...row, ok: false, error: dailyLimitError });
      continue;
    }
    results.push({ ...row, ...(await createOne(item, user, ip)) });
    const last = results.at(-1);
    if (last.error?.code === "DAILY_LIMIT_REACHED") dailyLimitError = last.error;
  }

  const counts = {
    total: results.length,
    created: results.filter((r) => r.ok && !r.existing).length,
    existing: results.filter((r) => r.existing).length,
    failed: results.filter((r) => !r.ok).length,
  };
  await audit(user._id, "link.bulk_created", counts, request);

  return Response.json({ results, counts, quota: await getDailyQuota(user) });
}

// Runs one item through createLink() and turns its HTTP answer into a result.
async function createOne({ longUrl, alias }, user, ip) {
  try {
    const res = await createLink({ body: { longUrl, alias }, user, ip });
    const body = await res.json();
    if (res.status === 201) return { ok: true, shortUrl: body.link.shortUrl, code: body.link.code };
    // 200 duplicate: the user already shortened this URL, so we give that
    // link back instead of making a second one (same as "Use existing link").
    if (body.duplicate) {
      return { ok: true, existing: true, shortUrl: body.existing.shortUrl, code: body.existing.code };
    }
    return { ok: false, error: body.error };
  } catch (error) {
    // An unexpected error (e.g. database hiccup) fails only this item.
    console.error("[bulk] create failed", error);
    return { ok: false, error: { code: "SERVER_ERROR", message: "Could not create this link. Please try again." } };
  }
}
