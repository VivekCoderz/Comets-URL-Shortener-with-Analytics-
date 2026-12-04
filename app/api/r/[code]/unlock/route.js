import { after, NextResponse } from "next/server";
import { z } from "zod";
import { checkPassword } from "@/lib/auth";
import { buildClickEvent } from "@/lib/clickEvent";
import { compactRouting, notLiveYet, pickDestination, visitorFrom } from "@/lib/routing";
import { pushClickEvent } from "@/lib/clicks";
import { connectDB } from "@/lib/db";
import { apiError, readJson } from "@/lib/errors";
import {
  clearPasswordFailures,
  clientIp,
  passwordLockStatus,
  PASSWORD_MAX_TRIES,
  recordPasswordFailure,
} from "@/lib/rateLimit";
import { LinkModel } from "@/models/Link";

// POST /api/r/[code]/unlock  { password }   (PRD FR-09, rule 7.6, test T10)
//
//   right password → 302 to the destination and ONE click is recorded
//                    (or 200 { url } when the caller asks for JSON, see below)
//   wrong password → 401 INVALID_PASSWORD, no click
//   5 wrong tries from one IP on one link → that IP is blocked on that link
//                    for 10 minutes: 429 + Retry-After, even with the right password
//
// The password page (app/p/[code]/page.jsx) sends `Accept: application/json`
// and gets 200 { url } back, then moves the browser there itself. A fetch()
// can't follow a 302 to another website (the browser blocks the cross-origin
// answer), so a plain 302 would look like an error on the page.

const unlockSchema = z.object({
  password: z.string({ error: "Password is required" }).trim().min(1, "Password is required").max(128),
});

function wantsJson(request) {
  return (request.headers.get("accept") ?? "")
    .split(",")
    .some((type) => type.split(";")[0].trim().toLowerCase() === "application/json");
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

  await connectDB();
  const link = await LinkModel.findOne({ code, isDeleted: false }).select("+passwordHash");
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
    const failure = await recordPasswordFailure(code, ip);
    const message = failure.locked
      ? `Wrong password. You have used all ${PASSWORD_MAX_TRIES} tries; try again in 10 minutes.`
      : `Wrong password. ${failure.triesLeft} ${failure.triesLeft === 1 ? "try" : "tries"} left.`;
    return apiError("INVALID_PASSWORD", message, 401);
  }

  // Right password: forget the earlier wrong tries and count the click.
  // Wrong tries are never counted as clicks (PRD rule 7.7).
  await clearPasswordFailures(code, ip);
  // Same smart routing as the normal redirect (lib/routing.js).
  const destination = pickDestination(routed, visitorFrom(request));
  const event = buildClickEvent(request, { id: String(link._id), code }, { variant: destination.variant });
  after(() => pushClickEvent(event));

  if (wantsJson(request)) return Response.json({ url: destination.url });
  return NextResponse.redirect(destination.url, 302);
}
