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
