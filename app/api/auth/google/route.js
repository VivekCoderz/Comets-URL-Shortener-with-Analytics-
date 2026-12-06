import { connection, NextResponse } from "next/server";
import { GOOGLE_STATE_COOKIE, GOOGLE_STATE_SECONDS, googleConfig, startGoogleLogin } from "@/lib/googleAuth";
import { clientIp, fixedWindowLimit, hashIp } from "@/lib/rateLimit";

// GET /api/auth/google → 302 to Google's sign-in page (lib/googleAuth.js).
export async function GET(request) {
  // Run on every request, never at build time: each visitor needs their own
  // random state, verifier and nonce (and the secrets aren't there at build).
  await connection();
  const config = googleConfig();
  if (!config) return NextResponse.redirect(new URL("/login?error=google-off", request.url), 302);

  // Same spirit as the login limit: 20 starts per 10 minutes per person.
  const limit = await fixedWindowLimit(`rl:google:${hashIp(clientIp(request))}`, 20, 10 * 60);
  if (!limit.ok) return NextResponse.redirect(new URL("/login?error=too-many", request.url), 302);

  const { url, cookie } = startGoogleLogin(config);
  const response = NextResponse.redirect(url, 302);
  response.cookies.set(GOOGLE_STATE_COOKIE, cookie, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    // "lax" so the cookie comes back on Google's top-level redirect to us.
    sameSite: "lax",
    path: "/api/auth/google",
    maxAge: GOOGLE_STATE_SECONDS,
  });
  return response;
}
