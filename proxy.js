import { errors, jwtVerify } from "jose";
import { NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import { apiError } from "@/lib/errors";

// Runs before /dashboard pages and /api routes.
//  - /dashboard: needs a valid login cookie, else go to /login.
//  - /api writes (POST, PATCH, DELETE…) sent with the login cookie must come
//    from our own site (CSRF protection on top of the SameSite=Lax cookie).
export async function proxy(request) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/api/")) return checkApiOrigin(request);
  return checkDashboardLogin(request);
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

// Another website can make a visitor's browser send a form or fetch to us.
// Browsers always add an Origin header to such writes, and it can't be faked
// by the other site, so we refuse any that names a different host.
function checkApiOrigin(request) {
  if (SAFE_METHODS.has(request.method)) return NextResponse.next();
  // Only cookie logins are at risk: API keys (Bearer, /api/v1) and the cron
  // secret aren't sent by browsers on their own.
  if (!request.cookies.get("token")) return NextResponse.next();
  if (request.headers.get("authorization")) return NextResponse.next();

  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");
  let sameHost = false;
  try {
    sameHost = origin ? new URL(origin).host === request.headers.get("host") : fetchSite === "same-origin";
  } catch {
    sameHost = false; // "null" or a broken Origin
  }
  // No Origin and no Sec-Fetch-Site: not a modern browser (curl, scripts),
  // which can't borrow a visitor's cookie anyway.
  if (!origin && !fetchSite) sameHost = true;
  if (sameHost) return NextResponse.next();

  return apiError("FORBIDDEN", "Request blocked: it did not come from this site.", 403);
}

async function checkDashboardLogin(request) {
  const token = request.cookies.get("token")?.value;
  const redirectToLogin = () =>
    NextResponse.redirect(new URL("/login", request.url));

  if (!token) return redirectToLogin();

  const secret = new TextEncoder().encode(getEnv().JWT_SECRET);
  let payload;

  try {
    ({ payload } = await jwtVerify(token, secret, { algorithms: ["HS256"] }));
  } catch (error) {
    if (error instanceof errors.JOSEError) return redirectToLogin();
    throw error;
  }

  if (!payload.sub) return redirectToLogin();
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/api/:path*"],
};
