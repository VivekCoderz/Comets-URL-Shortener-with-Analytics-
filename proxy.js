import { errors, jwtVerify } from "jose";
import { NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import { POSTS } from "@/lib/blog";
import { apiError } from "@/lib/errors";
import { isMainHost } from "@/lib/hosts";

// Runs before /dashboard pages, /api routes and blog posts.
//  - /dashboard: needs a valid login cookie, else go to /login.
//  - /api writes (POST, PATCH, DELETE…) sent with the login cookie must come
//    from our own site (CSRF protection on top of the SameSite=Lax cookie).
//  - /blog/<slug>: an unknown post must answer a real 404 (see checkBlogPost).
//  - /preview/<code>: an unknown code must answer a real 404 (see checkPreview).
//  - /: on a custom domain (go.brand.com) the home page goes to the main site.
export async function proxy(request) {
  const { pathname } = request.nextUrl;
  if (pathname === "/") return checkCustomDomainHome(request);
  if (pathname.startsWith("/api/")) return checkApiOrigin(request);
  if (pathname.startsWith("/blog/")) return checkBlogPost(request);
  if (pathname.startsWith("/preview/")) return checkPreview(request);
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

// With Cache Components a page starts streaming (status 200) before it can
// call notFound(), so an unknown /blog/<slug> would be a "soft 404" for Google.
// Here, before the page renders, we know every post (lib/blog), so unknown
// slugs are rewritten to a path no route matches: Next then shows the normal
// "Page not found" page with a real 404 status.
const BLOG_SLUGS = new Set(POSTS.map((post) => post.slug));

function checkBlogPost(request) {
  const slug = request.nextUrl.pathname.slice("/blog/".length).replace(/\/$/, "");
  if (BLOG_SLUGS.has(slug)) return NextResponse.next();
  return NextResponse.rewrite(new URL("/_missing/blog-post", request.url));
}

// Same soft-404 problem as the blog, but the codes are in MongoDB. The lookup
// is imported only here, so the database code isn't loaded for other paths.
// If the database can't be asked, the page itself decides (as before).
async function checkPreview(request) {
  let code;
  try {
    code = decodeURIComponent(request.nextUrl.pathname.slice("/preview/".length).replace(/\/$/, ""));
  } catch {
    code = ""; // broken %-escape: no link can have this code
  }
  try {
    const { previewExists } = await import("@/lib/preview");
    if (await previewExists(code)) return NextResponse.next();
  } catch (error) {
    console.warn(`[proxy] preview check failed: ${error?.message ?? error}`);
    return NextResponse.next();
  }
  return NextResponse.rewrite(new URL("/_missing/preview", request.url));
}

// go.brand.com/ has no link: send visitors to CometURL's home page instead of
// showing it under the owner's brand. go.brand.com/<code> is the redirect.
function checkCustomDomainHome(request) {
  if (isMainHost(request.headers.get("host"))) return NextResponse.next();
  return NextResponse.redirect(new URL("/", process.env.NEXT_PUBLIC_BASE_URL || request.url), 307);
}

async function checkDashboardLogin(request) {
  // The dashboard lives only on the main site: never log in on someone's
  // custom domain (the login cookie would be set for their domain).
  if (!isMainHost(request.headers.get("host")) && process.env.NEXT_PUBLIC_BASE_URL) {
    const { pathname, search } = request.nextUrl;
    return NextResponse.redirect(new URL(`${pathname}${search}`, process.env.NEXT_PUBLIC_BASE_URL), 307);
  }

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
  matcher: ["/", "/dashboard/:path*", "/api/:path*", "/blog/:slug", "/preview/:code"],
};
