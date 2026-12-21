import { describe, expect, it } from "vitest";
import { buildWhatsAppLink } from "@/components/WhatsAppLinkBuilder";
import { LANDING_LINKS } from "@/components/LandingPage";
import { isReserved } from "@/lib/reserved";
import { scoreUrl } from "@/lib/riskScore";
import { PUBLIC_PAGES } from "@/lib/site";

// Search landing pages: the WhatsApp link builder and the links between pages.

describe("buildWhatsAppLink", () => {
  it("joins country code and number, digits only", () => {
    expect(buildWhatsAppLink("91", "98765 43210", "")).toBe("https://wa.me/919876543210");
    expect(buildWhatsAppLink("+91", "(987) 654-3210", "")).toBe("https://wa.me/919876543210");
  });

  it("drops a leading 0 and a repeated country code", () => {
    expect(buildWhatsAppLink("91", "09876543210", "")).toBe("https://wa.me/919876543210");
    expect(buildWhatsAppLink("91", "919876543210", "")).toBe("https://wa.me/919876543210");
  });

  it("adds the message, encoded", () => {
    expect(buildWhatsAppLink("91", "9876543210", " Hi! Order 2 kg & deliver? ")).toBe(
      "https://wa.me/919876543210?text=Hi!%20Order%202%20kg%20%26%20deliver%3F",
    );
  });

  it("refuses numbers that are too short or too long", () => {
    expect(buildWhatsAppLink("91", "12345", "")).toBeNull();
    expect(buildWhatsAppLink("91", "1234567890123456", "")).toBeNull();
  });

  it("makes links Link Guardian sees as low risk", () => {
    const link = buildWhatsAppLink("91", "9876543210", "Hi, I want to order");
    expect(scoreUrl(link).level).toBe("low");
  });
});

describe("landing page links", () => {
  it("every linked tool page is in the sitemap and can't be taken as an alias", () => {
    const sitemapPaths = PUBLIC_PAGES.map((page) => page.path);
    for (const [, href] of LANDING_LINKS) {
      expect(sitemapPaths).toContain(href);
      if (href !== "/") expect(isReserved(href.slice(1))).toBe(true);
    }
  });
});

// The SEO landing pages added for launch. Each must have its own title and
// description (no duplicate pages for Google), a canonical URL, be in the
// sitemap and be reserved as an alias.
const NEW_PAGES = [
  ["/free-url-shortener", () => import("@/app/free-url-shortener/page")],
  ["/best-url-shortener", () => import("@/app/best-url-shortener/page")],
  ["/tinyurl-alternative", () => import("@/app/tinyurl-alternative/page")],
  ["/rebrandly-alternative", () => import("@/app/rebrandly-alternative/page")],
  ["/custom-url-shortener", () => import("@/app/custom-url-shortener/page")],
  ["/url-shortener-with-analytics", () => import("@/app/url-shortener-with-analytics/page")],
  ["/utm-link-builder", () => import("@/app/utm-link-builder/page")],
  ["/link-management", () => import("@/app/link-management/page")],
  ["/url-shortener-for-business", () => import("@/app/url-shortener-for-business/page")],
  // QR code and short-link guides (December 2026).
  ["/qr-code-kaise-banaye", () => import("@/app/qr-code-kaise-banaye/page")],
  ["/whatsapp-link-kaise-banaye", () => import("@/app/whatsapp-link-kaise-banaye/page")],
  ["/sms-link-shortener", () => import("@/app/sms-link-shortener/page")],
  ["/google-review-qr-code", () => import("@/app/google-review-qr-code/page")],
  ["/restaurant-menu-qr-code", () => import("@/app/restaurant-menu-qr-code/page")],
  ["/business-card-qr-code", () => import("@/app/business-card-qr-code/page")],
];

// The older landing pages, so the new ones can't copy their titles either.
const OLD_PAGES = [
  () => import("@/app/qr-code-generator/page"),
  () => import("@/app/whatsapp-link-shortener/page"),
  () => import("@/app/instagram-bio-link/page"),
  () => import("@/app/bitly-alternative/page"),
  () => import("@/app/link-chhota-kaise-kare/page"),
  () => import("@/app/features/page"),
];

describe("SEO landing pages", () => {
  it.each(NEW_PAGES)("%s has its own metadata, canonical, sitemap entry and reserved alias", async (path, load) => {
    const { metadata, default: Page } = await load();
    expect(typeof Page).toBe("function");
    expect(metadata.title.length).toBeGreaterThan(10);
    expect(metadata.title.length).toBeLessThanOrEqual(60);
    expect(metadata.description.length).toBeGreaterThan(50);
    expect(metadata.description.length).toBeLessThanOrEqual(170);
    expect(metadata.alternates.canonical).toBe(path);
    expect(metadata.openGraph).toMatchObject({ title: metadata.title, description: metadata.description, url: path });
    expect(metadata.twitter).toMatchObject({ title: metadata.title, description: metadata.description });
    expect(PUBLIC_PAGES.map((page) => page.path)).toContain(path);
    expect(isReserved(path.slice(1))).toBe(true);
  });

  it("no two landing pages share a title or description", async () => {
    const all = await Promise.all([...NEW_PAGES.map(([, load]) => load()), ...OLD_PAGES.map((load) => load())]);
    const titles = all.map(({ metadata }) => metadata.title);
    const descriptions = all.map(({ metadata }) => metadata.description);
    expect(new Set(titles).size).toBe(titles.length);
    expect(new Set(descriptions).size).toBe(descriptions.length);
  });

  it("sends /free-qr-code-generator to /qr-code-generator with a permanent redirect", async () => {
    const { default: nextConfig } = await import("../next.config.mjs");
    const redirects = await nextConfig.redirects();
    expect(redirects).toContainEqual({ source: "/free-qr-code-generator", destination: "/qr-code-generator", permanent: true });
    // Not a page of its own, and nobody can take it as an alias.
    expect(PUBLIC_PAGES.map((page) => page.path)).not.toContain("/free-qr-code-generator");
    expect(isReserved("free-qr-code-generator")).toBe(true);
  });
});
