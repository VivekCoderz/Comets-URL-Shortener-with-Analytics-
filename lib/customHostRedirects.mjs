import { RESERVED_WORDS } from "./reserved.mjs";

// On someone's custom domain (go.brand.com, see lib/domains.js) only the
// short links themselves should open. Our own pages (/pricing, /login,
// /blog/…) are sent to the main site, so CometURL is never shown under
// another brand and Google never sees duplicate pages there.
// next.config.mjs turns this into redirects that only run when the host is
// NOT ours (Next's `missing: [{ type: "host" }]`), so the main site and the
// short-link redirect itself are untouched. Plain JS, no app imports: the
// config file can't use the "@/" paths.

// Paths a visitor of a short link may still need on the custom domain.
const LINK_PATHS = new Set([
  "p", // password page /p/<code>
  "expired",
  "unsafe",
  "link-not-found",
  "link-scheduled",
  "api", // /api/r/<code>/unlock (password form), and API calls of those pages
  "_next",
  "static",
  "assets",
  "favicon.ico",
  "robots.txt",
  "manifest.webmanifest",
]);

// Every reserved word that is one of our pages, e.g. "pricing", "blog".
export const SITE_PAGE_WORDS = RESERVED_WORDS.filter((word) => !LINK_PATHS.has(word));

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Hosts where the whole site lives: the main site, Vercel previews, laptops.
// (Same rule as isMainHost() in lib/hosts.js.)
export function mainHostPattern(baseUrl) {
  const hosts = [".+\\.vercel\\.app", "localhost", "127\\.0\\.0\\.1"];
  try {
    hosts.unshift(escapeRegex(new URL(baseUrl).hostname));
  } catch {
    // no base URL: previews and laptops only
  }
  return `(?:${hosts.join("|")})(?::\\d+)?`;
}

// Redirect rules for next.config.mjs. Temporary (307): a domain can be
// removed or change owner, so browsers must not remember these.
export function customHostRedirects(baseUrl) {
  if (!baseUrl) return [];
  const base = baseUrl.replace(/\/$/, "");
  const missing = [{ type: "host", value: mainHostPattern(baseUrl) }];
  return SITE_PAGE_WORDS.flatMap((word) => [
    { source: `/${word}`, destination: `${base}/${word}`, permanent: false, missing },
    { source: `/${word}/:path*`, destination: `${base}/${word}/:path*`, permanent: false, missing },
  ]);
}
