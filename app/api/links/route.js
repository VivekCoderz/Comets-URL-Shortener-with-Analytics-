import { getCurrentUser } from "@/lib/auth";
import { apiError, readJson } from "@/lib/errors";
import { getOrMakeGuest, setGuestCookie } from "@/lib/guestLinks";
import { createLink, listLinks } from "@/lib/linkService";
import { clientIp, fixedWindowLimit, hashIp, tooManyResponse } from "@/lib/rateLimit";

// Dashboard link routes (login cookie). The rules themselves live in
// lib/linkService.js, shared with the public API (/api/v1/links).

// Short burst limit on creating links (security fix): the daily limit stops
// a flood over a day, this one stops a script firing hundreds of requests in
// a minute. Guests: 20 a minute per IP. Logged-in users: 60 a minute.
// The public API (/api/v1/links) is not limited here: it has its own per-key
// limit of 60 a minute (takeApiRequest in lib/rateLimit.js).
const GUEST_CREATES_PER_MINUTE = 20;
const USER_CREATES_PER_MINUTE = 60;

// GET /api/links?page=1&limit=20&search=fest  →  200 { links, page, limit, total }
// Lists the logged-in user's own links, newest first (board task CMT-11).
export async function GET(request) {
  // getCurrentUser() also connects to MongoDB. Guests (no cookie) get null.
  const user = await getCurrentUser();
  if (!user) return apiError("UNAUTHORIZED", "Please log in", 401);
  return listLinks(user, Object.fromEntries(new URL(request.url).searchParams));
}

// POST /api/links  { longUrl, alias?, title?, password?, forceNew?, expiresAt?, maxClicks? }
// Works for guests (no cookie) and for logged-in users (board tasks CMT-12, CMT-15).
// All answers are listed above createLink() in lib/linkService.js, plus
// 429 RATE_LIMITED (with Retry-After) when the per-minute limit is hit.
export async function POST(request) {
  const user = await getCurrentUser(); // null = guest
  const ip = clientIp(request);

  // Checked before reading the body or any other work. A guest with no IP only
  // happens on a laptop (npm run dev, tests), like in takeDailyLink(): then the
  // guest burst limit is skipped, so teammates don't share one counter.
  const burstKey = user ? `rl:create-min:user:${user._id}` : ip !== "unknown" ? `rl:create-min:${hashIp(ip)}` : null;
  if (burstKey) {
    const limit = await fixedWindowLimit(
      burstKey,
      user ? USER_CREATES_PER_MINUTE : GUEST_CREATES_PER_MINUTE,
      60,
    );
    if (!limit.ok) {
      return tooManyResponse(apiError, limit.retryAfter, "Too many links in a short time. Please wait a minute.");
    }
  }

  const body = await readJson(request);
  if (user) return createLink({ body, user, ip, request });

  // A guest's link remembers the browser that made it, so it can show up under
  // "Your recent links" and move to their account at sign-up or login (lib/guestLinks.js).
  const { token, guestKey } = await getOrMakeGuest();
  const response = await createLink({ body, user, guestKey, ip, request });
  if (response.status === 201) await setGuestCookie(token);
  return response;
}
