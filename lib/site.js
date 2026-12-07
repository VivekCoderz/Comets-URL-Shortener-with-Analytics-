import { getEnv } from "@/lib/env";

// Site-wide facts used for SEO (titles, sitemap, structured data) and the
// legal pages. No secrets here: everything is public.

export const SITE_NAME = "CometURL";
export const SITE_TAGLINE = "Shorten • Share • Track";
export const SITE_DESCRIPTION =
  "Free URL shortener with custom QR codes, real click analytics, link safety checks and a developer API. Shorten, share and track every link.";

// The date the legal pages were last changed (shown on the pages).
export const LEGAL_UPDATED = "6 December 2026";

// https://cometurl.vercel.app (no trailing slash)
export function siteUrl() {
  return getEnv({ publicOnly: true }).NEXT_PUBLIC_BASE_URL.replace(/\/$/, "");
}

// Optional public contact address (NEXT_PUBLIC_CONTACT_EMAIL). Pages show the
// /report form instead when it isn't set.
export function contactEmail() {
  return getEnv({ publicOnly: true }).NEXT_PUBLIC_CONTACT_EMAIL ?? null;
}

// Pages for search engines (app/sitemap.js). Private pages (dashboard,
// password and status pages, short links themselves) are left out on purpose.
export const PUBLIC_PAGES = [
  { path: "/", priority: 1, changeFrequency: "weekly" },
  { path: "/features", priority: 0.9, changeFrequency: "monthly" },
  { path: "/qr-code-generator", priority: 0.9, changeFrequency: "monthly" },
  { path: "/whatsapp-link-shortener", priority: 0.8, changeFrequency: "monthly" },
  { path: "/instagram-bio-link", priority: 0.8, changeFrequency: "monthly" },
  { path: "/bitly-alternative", priority: 0.8, changeFrequency: "monthly" },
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
  { path: "/pricing", priority: 0.8, changeFrequency: "monthly" },
  { path: "/docs", priority: 0.7, changeFrequency: "monthly" },
  { path: "/signup", priority: 0.6, changeFrequency: "yearly" },
  { path: "/login", priority: 0.4, changeFrequency: "yearly" },
  { path: "/report", priority: 0.4, changeFrequency: "yearly" },
  { path: "/privacy", priority: 0.3, changeFrequency: "yearly" },
  { path: "/terms", priority: 0.3, changeFrequency: "yearly" },
  { path: "/acceptable-use", priority: 0.3, changeFrequency: "yearly" },
];

// ---- Structured data (schema.org JSON-LD) --------------------------------

export function organizationJsonLd() {
  const url = siteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    url,
    logo: `${url}/assets/apple-touch-icon.png`,
    slogan: SITE_TAGLINE,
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

// The app itself, with the free plan as an offer (shows "Free" in results).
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

export function faqJsonLd(faq) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map(([question, answer]) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: { "@type": "Answer", text: answer },
    })),
  };
}

export function howToJsonLd({ name, steps }) {
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name,
    step: steps.map(([title, text], index) => ({ "@type": "HowToStep", position: index + 1, name: title, text })),
  };
}
