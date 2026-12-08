// Security headers for every page and API answer (System Design: security).
// The CSP is static (no nonces) so pages can still be prerendered with
// cacheComponents; Next.js needs 'unsafe-inline' for its own boot scripts,
// and 'unsafe-eval' only in development (React fast refresh).
const isDev = process.env.NODE_ENV !== "production";
// Only ask browsers to upgrade http to https when the site itself is on https.
const isHttps = (process.env.NEXT_PUBLIC_BASE_URL ?? "").startsWith("https://");

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  // QR codes are data: URLs; favicons of destinations are not loaded.
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  // Nobody may put our pages in a frame (clickjacking on the unlock page).
  "frame-ancestors 'none'",
  ...(isHttps ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

/** @type {import("next").NextConfig} */
const nextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  // Permanent (308) redirects. /free-qr-code-generator would only repeat
  // /qr-code-generator (a duplicate page for Google), so people searching that
  // name are sent to the one QR page instead. Redirects run before pages and
  // short links, so the word is also reserved in lib/reserved.js.
  async redirects() {
    return [{ source: "/free-qr-code-generator", destination: "/qr-code-generator", permanent: true }];
  },
};

export default nextConfig;
