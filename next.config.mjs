import { buildContentSecurityPolicy } from "./lib/csp.mjs";
import { customHostRedirects } from "./lib/customHostRedirects.mjs";

// Security headers for every page and API answer (System Design: security).
// The CSP itself is built in lib/csp.mjs (see the notes there).
// This file runs before the app, so like the two lines below it reads
// process.env directly; the GA id's format is still checked by getEnv()
// (lib/env.js) when the pages build, which stops a build with a bad id.
const isDev = process.env.NODE_ENV !== "production";
// Only ask browsers to upgrade http to https when the site itself is on https.
const isHttps = (process.env.NEXT_PUBLIC_BASE_URL ?? "").startsWith("https://");
// Google Analytics hosts are allowed only when NEXT_PUBLIC_GA_ID is set at build time.
const gaEnabled = Boolean(process.env.NEXT_PUBLIC_GA_ID);

const contentSecurityPolicy = buildContentSecurityPolicy({ isDev, isHttps, gaEnabled });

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
  //
  // On a custom domain (go.brand.com) our own pages go to the main site
  // (lib/customHostRedirects.mjs); short links keep opening there.
  async redirects() {
    return [
      { source: "/free-qr-code-generator", destination: "/qr-code-generator", permanent: true },
      ...customHostRedirects(process.env.NEXT_PUBLIC_BASE_URL),
    ];
  },
};

export default nextConfig;
