import { after, NextResponse } from "next/server";
import { z } from "zod";
import { checkPassword } from "@/lib/auth";
import { buildClickEvent } from "@/lib/clickEvent";
import { expiredResponse, takeClick } from "@/lib/clickLimit";
import { compactRouting, notLiveYet, pickDestination, visitorFrom } from "@/lib/routing";
import { pushClickEvent } from "@/lib/clicks";
import { connectDB } from "@/lib/db";
import { apiError, readJson } from "@/lib/errors";
import {
  clearPasswordFailures,
  clientIp,
  fixedWindowLimit,
  passwordLockStatus,
  PASSWORD_MAX_TRIES,
  recordPasswordFailure,
} from "@/lib/rateLimit";
import { getRedis } from "@/lib/redis";
import { LinkModel } from "@/models/Link";

// POST /api/r/[code]/unlock  { password }   (PRD FR-09, rule 7.6, test T10)
//
//   right password → 302 to the destination and ONE click is recorded
//                    (or 200 { url } when the caller asks for JSON, see below)
//   wrong password → 401 INVALID_PASSWORD, no click
//   5 wrong tries from one IP on one link → that IP is blocked on that link
//                    for 10 minutes: 429 + Retry-After, even with the right password
//   100 wrong tries on one link in an hour, from ANY IPs → the whole link is
//                    blocked for the rest of that hour (429), so changing IPs
//                    doesn't give unlimited guesses
//   click limit (maxClicks) → checked here, after the right password, exactly
//                    like the normal redirect (app/[code]/route.js). The redirect
//                    only READS the count for password links, so opening the
//                    password page or typing a wrong password uses up nothing.
//
// The password page (app/p/[code]/page.jsx) sends `Accept: application/json`
// and gets 200 { url } back, then moves the browser there itself. A fetch()
// can't follow a 302 to another website (the browser blocks the cross-origin
// answer), so a plain 302 would look like an error on the page.

const unlockSchema = z.object({
  password: z.string({ error: "Password is required" }).trim().min(1, "Password is required").max(128),
});

// Per-LINK ceiling on wrong passwords, on top of the per-IP lockout above.
// Redis key rl:pwfail-link:{code}; the first wrong try starts the 1-hour window.
const LINK_FAIL_LIMIT = 100;
const LINK_FAIL_WINDOW_SECONDS = 60 * 60;
const linkFailKey = (code) => `rl:pwfail-link:${code}`;

function wantsJson(request) {
  return (request.headers.get("accept") ?? "")
    .split(",")
    .some((type) => type.split(";")[0].trim().toLowerCase() === "application/json");
}

function linkLockedResponse(code, retryAfter) {
  console.warn(`[unlock] too many wrong passwords on link ${code}; locked for ${retryAfter}s`);
  const res = apiError(
    "TOO_MANY_ATTEMPTS",
    `Too many wrong passwords on this link. Try again in ${Math.ceil(retryAfter / 60)} minutes.`,
    429,
  );
  res.headers.set("Retry-After", String(retryAfter));
  return res;
}

// READ only: has this link already gone over its wrong-password ceiling?
// Returns the seconds left in the window, or 0 when it is not locked.
async function linkLockSeconds(code) {
  const redis = getRedis();
  const count = Number((await redis.get(linkFailKey(code))) ?? 0);
  if (count <= LINK_FAIL_LIMIT) return 0;
  const ttl = await redis.ttl(linkFailKey(code));
  return ttl > 0 ? ttl : LINK_FAIL_WINDOW_SECONDS;
}

export async function POST(request, { params }) {
  const { code: rawCode } = await params; // in Next.js 16, params is a Promise
  const code = String(rawCode).toLowerCase();

  const parsed = unlockSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid password", 400);
  }

  // Blocked IPs are refused BEFORE the password is compared, so a blocked
  // attacker learns nothing, not even when they finally guess right.
  const ip = clientIp(request);
  const lock = await passwordLockStatus(code, ip);
  if (lock.locked) {
    const res = apiError(
      "TOO_MANY_ATTEMPTS",
      `Too many wrong passwords. Try again in ${Math.ceil(lock.retryAfter / 60)} minutes.`,
      429,
    );
    res.headers.set("Retry-After", String(lock.retryAfter));
    return res;
  }
  // The whole link is locked (too many wrong tries from all IPs together).
  const linkLock = await linkLockSeconds(code);
  if (linkLock > 0) return linkLockedResponse(code, linkLock);

  await connectDB();
  const host = request.headers.get("host");
  const isCustomHost = host && !/^(?:localhost|127\.0\.0\.1)(?::\d+)?$/i.test(host) && !/\.vercel\.app(?::\d+)?$/i.test(host);
  const customDomain = isCustomHost ? host.toLowerCase().replace(/:\d+$/, "") : null;
  const link = customDomain
    ? await LinkModel.findOne({ domain: customDomain, code, isDeleted: false }).select("+passwordHash")
    : (await LinkModel.findOne({ domain: null, code, isDeleted: false }).select("+passwordHash")) ||
      (await LinkModel.findOne({ code, isDeleted: false }).select("+passwordHash"));
  if (!link || !link.passwordHash) return apiError("NOT_FOUND", "Link not found", 404);

  // A disabled, expired or unsafe link stays closed even with the right password.
  if (!link.isActive || (link.expiresAt && link.expiresAt.getTime() <= Date.now())) {
    return apiError("LINK_EXPIRED", "This link has expired.", 410);
  }
  if (link.safetyStatus === "unsafe") {
    return apiError("UNSAFE_URL", "This link was flagged as unsafe.", 422);
  }
  const routed = { url: link.longUrl, routing: compactRouting(link.routing) };
  if (notLiveYet(routed)) return apiError("LINK_NOT_LIVE", "This link isn't live yet.", 425);

  const ok = await checkPassword(parsed.data.password, link.passwordHash);
  if (!ok) {
    const linkFails = await fixedWindowLimit(linkFailKey(code), LINK_FAIL_LIMIT, LINK_FAIL_WINDOW_SECONDS);
    if (!linkFails.ok) return linkLockedResponse(code, linkFails.retryAfter);
    const failure = await recordPasswordFailure(code, ip);
    const message = failure.locked
      ? `Wrong password. You have used all ${PASSWORD_MAX_TRIES} tries; try again in 10 minutes.`
      : `Wrong password. ${failure.triesLeft} ${failure.triesLeft === 1 ? "try" : "tries"} left.`;
    return apiError("INVALID_PASSWORD", message, 401);
  }

  // Right password: forget the earlier wrong tries and count the click.
  // Wrong tries are never counted as clicks (PRD rule 7.7).
  await clearPasswordFailures(code, ip);

  // Click limit: use up one click now (same key and rules as the redirect,
  // lib/clickLimit.js). Over the limit → the owner's fallback URL if set,
  // else "expired", like the redirect. No click is recorded then.
  if (!(await takeClick(code, link.maxClicks, link.domain ?? null))) {
    const fallback = routed.routing?.fallbackUrl;
    if (!fallback) return expiredResponse(request);
    if (wantsJson(request)) return Response.json({ url: fallback });
    return NextResponse.redirect(fallback, 302);
  }

  // Same smart routing as the normal redirect (lib/routing.js).
  const destination = pickDestination(routed, visitorFrom(request));
  const event = buildClickEvent(request, { id: String(link._id), code }, { variant: destination.variant });
  after(() => pushClickEvent(event));

  if (wantsJson(request)) return Response.json({ url: destination.url });
  return NextResponse.redirect(destination.url, 302);
}
