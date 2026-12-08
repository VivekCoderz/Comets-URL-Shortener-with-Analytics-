// Builds the Content-Security-Policy header (used by next.config.mjs).
// A .mjs file because next.config.mjs loads it directly with Node.
// In its own file so a test can check it without starting Next.js.
//
// The CSP is static (no nonces) so pages can still be prerendered with
// cacheComponents; Next.js needs 'unsafe-inline' for its own boot scripts,
// and 'unsafe-eval' only in development (React fast refresh).
//
//   isDev      true in `next dev`
//   isHttps    the site itself is on https (then ask browsers to upgrade http)
//   gaEnabled  NEXT_PUBLIC_GA_ID is set: allow Google Analytics hosts. The
//              script still loads only after the visitor presses Accept.

// Where gtag.js comes from, and where it sends its hits.
export const GA_SCRIPT_HOST = "https://www.googletagmanager.com";
export const GA_CONNECT_HOSTS = [
  "https://*.google-analytics.com",
  "https://*.analytics.google.com",
  GA_SCRIPT_HOST,
];

export function buildContentSecurityPolicy({ isDev = false, isHttps = false, gaEnabled = false } = {}) {
  const ga = (hosts) => (gaEnabled ? ` ${hosts.join(" ")}` : "");

  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}${ga([GA_SCRIPT_HOST])}`,
    "style-src 'self' 'unsafe-inline'",
    // QR codes are data: URLs; favicons of destinations are not loaded.
    // Google Analytics may send a hit as an image request.
    `img-src 'self' data: blob:${ga(GA_CONNECT_HOSTS)}`,
    "font-src 'self' data:",
    `connect-src 'self'${ga(GA_CONNECT_HOSTS)}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    // Nobody may put our pages in a frame (clickjacking on the unlock page).
    "frame-ancestors 'none'",
    ...(isHttps ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}
