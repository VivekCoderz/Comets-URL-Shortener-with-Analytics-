import { getEnv } from "@/lib/env";

// Site-wide facts used for SEO (titles, sitemap, structured data) and the
// legal pages. No secrets here: everything is public.

export const SITE_NAME = "CometURL";
export const SITE_TAGLINE = "Shorten • Share • Track";
export const SITE_DESCRIPTION =
  "Free URL shortener with custom QR codes, real click analytics, link safety checks and a developer API. Shorten, share and track every link.";
// Title of the home page, and the default for pages without their own.
export const SITE_TITLE = "CometURL: Free URL Shortener, QR Code Generator & Analytics";

// Social preview picture for every page (public/assets/og-image.png).
export const OG_IMAGE = {
  url: "/assets/og-image.png",
  width: 1200,
  height: 630,
  alt: "CometURL: Shorten • Share • Track",
};

// The date the legal pages were last changed (shown on the pages).
export const LEGAL_UPDATED = "23 December 2026";

// https://cometurl.vercel.app (no trailing slash)
export function siteUrl() {
  return getEnv({ publicOnly: true }).NEXT_PUBLIC_BASE_URL.replace(/\/$/, "");
}

// The team's contact address, shown in the footer and on the legal pages.
export const TEAM_EMAIL = "cometurl.team@gmail.com";

// Public contact address: NEXT_PUBLIC_CONTACT_EMAIL when it is set, otherwise
// the team address above.
export function contactEmail() {
  return getEnv({ publicOnly: true }).NEXT_PUBLIC_CONTACT_EMAIL ?? TEAM_EMAIL;
}

// The team's own accounts, linked in the footer and in the search data below.
export const SOCIAL_LINKS = [
  { name: "Instagram", url: "https://www.instagram.com/cometurl/" },
  { name: "Facebook", url: "https://www.facebook.com/profile.php?id=61597760107014" },
  { name: "X", url: "https://x.com/cometurl" },
  { name: "Threads", url: "https://www.threads.com/@cometurl" },
  { name: "LinkedIn", url: "https://www.linkedin.com/company/cometurl/" },
];

// Pages for search engines (app/sitemap.js). Private pages (dashboard, login,
// password and status pages, short links themselves) are left out on purpose.
// Optional per page: lastModified ("2026-12-20") when the page changed after
// the sitemap's default date.
export const PUBLIC_PAGES = [
  { path: "/", priority: 1, changeFrequency: "weekly" },
  { path: "/hi", priority: 0.9, changeFrequency: "weekly", lastModified: "2026-12-23" },
  { path: "/sample-analytics", priority: 0.6, changeFrequency: "monthly", lastModified: "2026-12-23" },
  { path: "/features", priority: 0.9, changeFrequency: "monthly" },
  { path: "/qr-code-generator", priority: 0.9, changeFrequency: "monthly" },
  { path: "/whatsapp-link-shortener", priority: 0.8, changeFrequency: "monthly" },
  { path: "/instagram-bio-link", priority: 0.8, changeFrequency: "monthly" },
  { path: "/bitly-alternative", priority: 0.8, changeFrequency: "monthly" },
  { path: "/bulk-url-shortener", priority: 0.8, changeFrequency: "monthly" },
  { path: "/link-chhota-kaise-kare", priority: 0.8, changeFrequency: "monthly" },
  { path: "/free-url-shortener", priority: 0.8, changeFrequency: "monthly" },
  { path: "/custom-url-shortener", priority: 0.8, changeFrequency: "monthly" },
  { path: "/url-shortener-with-analytics", priority: 0.8, changeFrequency: "monthly" },
  { path: "/utm-link-builder", priority: 0.8, changeFrequency: "monthly" },
  { path: "/link-management", priority: 0.7, changeFrequency: "monthly" },
  { path: "/url-shortener-for-business", priority: 0.7, changeFrequency: "monthly" },
  { path: "/best-url-shortener", priority: 0.7, changeFrequency: "monthly" },
  { path: "/tinyurl-alternative", priority: 0.7, changeFrequency: "monthly" },
  { path: "/rebrandly-alternative", priority: 0.7, changeFrequency: "monthly" },
  // Comparison pages (facts in lib/compare.js), added after the default date.
  { path: "/compare", priority: 0.7, changeFrequency: "monthly", lastModified: "2026-12-08" },
  { path: "/compare/bitly", priority: 0.7, changeFrequency: "monthly", lastModified: "2026-12-08" },
  { path: "/compare/tinyurl", priority: 0.7, changeFrequency: "monthly", lastModified: "2026-12-08" },
  { path: "/compare/rebrandly", priority: 0.7, changeFrequency: "monthly", lastModified: "2026-12-08" },
  { path: "/compare/short-io", priority: 0.7, changeFrequency: "monthly", lastModified: "2026-12-08" },
  // QR code and short-link guides, added after the default date.
  { path: "/qr-code-kaise-banaye", priority: 0.8, changeFrequency: "monthly", lastModified: "2026-12-21" },
  { path: "/whatsapp-link-kaise-banaye", priority: 0.8, changeFrequency: "monthly", lastModified: "2026-12-21" },
  { path: "/sms-link-shortener", priority: 0.8, changeFrequency: "monthly", lastModified: "2026-12-21" },
  { path: "/google-review-qr-code", priority: 0.8, changeFrequency: "monthly", lastModified: "2026-12-21" },
  { path: "/restaurant-menu-qr-code", priority: 0.8, changeFrequency: "monthly", lastModified: "2026-12-21" },
  { path: "/business-card-qr-code", priority: 0.8, changeFrequency: "monthly", lastModified: "2026-12-21" },
  { path: "/pricing", priority: 0.8, changeFrequency: "monthly" },
  { path: "/blog", priority: 0.7, changeFrequency: "weekly" },
  { path: "/docs", priority: 0.7, changeFrequency: "monthly" },
  { path: "/signup", priority: 0.6, changeFrequency: "yearly" },
  { path: "/report", priority: 0.4, changeFrequency: "yearly" },
  { path: "/privacy", priority: 0.3, changeFrequency: "yearly" },
  { path: "/terms", priority: 0.3, changeFrequency: "yearly" },
  { path: "/acceptable-use", priority: 0.3, changeFrequency: "yearly" },
];

// The home page in both languages, for the "alternates" of app/page.jsx and
// app/hi/page.jsx (hreflang links, so Google shows the right one).
export const HOME_LANGUAGES = { en: "/", hi: "/hi", "x-default": "/" };

// ---- Page metadata --------------------------------------------------------

// Title, description, canonical URL and social previews for one public page.
// Next.js does NOT merge a page's openGraph / twitter objects with the ones in
// app/layout.jsx: the page's object replaces the layout's whole object. So
// every page gets the full set here (with the picture), not just a title.
//   path    "/pricing" (relative: metadataBase in app/layout.jsx adds the domain)
//   locale  "hi_IN" for the Hindi page
export function pageMetadata({ title, description, path, locale = "en_IN" }) {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale,
      title,
      description,
      url: path,
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [OG_IMAGE.url],
    },
  };
}

// For pages that must not appear in search results (login, dashboard,
// password and status pages). "follow" stays on, so their links still count.
export const NO_INDEX = { index: false, follow: true };

// ---- Structured data (schema.org JSON-LD) --------------------------------
// No FAQPage or HowTo data on purpose: Google no longer shows FAQ rich results
// for normal sites and has dropped HowTo rich results. The FAQ and the steps
// are still on the pages as normal text, for people.

export function organizationJsonLd() {
  const url = siteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    url,
    logo: `${url}/assets/apple-touch-icon.png`,
    slogan: SITE_TAGLINE,
    sameAs: SOCIAL_LINKS.map((account) => account.url),
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: siteUrl(),
    description: SITE_DESCRIPTION,
  };
}

// The app itself, with the free plan as the only offer (shows "Free" in
// results). No ratings or reviews: we only state what is true.
export function appJsonLd({ name = SITE_NAME, description = SITE_DESCRIPTION, path = "/" } = {}) {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name,
    url: `${siteUrl()}${path === "/" ? "" : path}`,
    description,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Any (web browser)",
    offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
  };
}

// Breadcrumb trail (components/Breadcrumbs.jsx), e.g.
// [{ name: "Home", path: "/" }, { name: "Pricing", path: "/pricing" }].
// Google wants full URLs here, so the domain is added.
export function breadcrumbJsonLd(items) {
  const url = siteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: `${url}${item.path === "/" ? "" : item.path}`,
    })),
  };
}
