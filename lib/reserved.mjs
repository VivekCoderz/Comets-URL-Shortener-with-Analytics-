// Words that can never be used as a custom alias (PRD FR-04).
// Most are top-level routes of the app: if someone took /login or /api as an
// alias, their short link would hide (or break) that page.
// Keep this list in lower case; isReserved() lower-cases what it checks.
// No server-only code here, so the browser form can import it too.
export const RESERVED_WORDS = [
  "api",
  "login",
  "signup",
  "logout",
  "dashboard",
  "p",
  "expired",
  "link-not-found",
  "admin",
  "health",
  "pricing",
  "_next",
  "static",
  "assets",
  "qr",
  "docs",
  "help",
  "settings",
  "favicon.ico",
  "robots.txt",
  // Pages added later: the unsafe-link warning (FR-13), plan page, sitemap.
  "unsafe",
  "billing",
  "sitemap.xml",
  "openapi.json",
  // Abuse report page (Link Guardian), smart routing "not live yet" page.
  "report",
  "link-scheduled",
  // Public pages added for launch (SEO and legal).
  "features",
  "qr-code-generator",
  "privacy",
  "terms",
  "acceptable-use",
  // Search landing pages (components/LandingPage.jsx).
  "whatsapp-link-shortener",
  "instagram-bio-link",
  "bitly-alternative",
  "link-chhota-kaise-kare",
  "free-url-shortener",
  "best-url-shortener",
  "tinyurl-alternative",
  "rebrandly-alternative",
  "custom-url-shortener",
  "url-shortener-with-analytics",
  "utm-link-builder",
  "link-management",
  "url-shortener-for-business",
  // Permanent redirect to /qr-code-generator (next.config.mjs).
  "free-qr-code-generator",
  "bulk-url-shortener",
  "manifest.webmanifest",
  // Blog (app/blog).
  "blog",
  // Comparison pages (app/compare).
  "compare",
  // Public link preview page (app/preview/[code]).
  "preview",
  // QR code and short-link guides (components/LandingPage.jsx).
  "qr-code-kaise-banaye",
  "whatsapp-link-kaise-banaye",
  "sms-link-shortener",
  "google-review-qr-code",
  "restaurant-menu-qr-code",
  "business-card-qr-code",
  // Hindi home page and the sample analytics dashboard.
  "hi",
  "sample-analytics",
];

const reservedSet = new Set(RESERVED_WORDS);

// Aliases are case-insensitive, so "API" and "Login" are reserved too.
export function isReserved(word) {
  return reservedSet.has(String(word).toLowerCase());
}
