// The visitor's IP address, read from the headers our host adds. Shared by the
// rate limits (lib/rateLimit.js re-exports it) and click tracking
// (lib/clickEvent.js). No other imports, so any file can use it.
//
// IMPORTANT: the app must run behind Vercel (or a proxy that sets these
// headers itself). Without one, a visitor can send any x-forwarded-for and
// pick their own "IP", which would dodge the rate limits.
//   1. x-real-ip: Vercel sets it to the real visitor IP and overwrites
//      whatever the visitor sent, so it is trusted first.
//   2. otherwise the first x-forwarded-for value (local dev and tests send
//      this one to pretend to be different visitors).
// Returns "unknown" when neither header is there.
export function clientIp(request) {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}
