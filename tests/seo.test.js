import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import manifest from "@/app/manifest";
import { HOME_FAQ } from "@/lib/faq";
import { isReserved } from "@/lib/reserved";
import { faqJsonLd, PUBLIC_PAGES } from "@/lib/site";
import { POSTS } from "@/lib/blog";

// SEO files (robots.txt, sitemap.xml, manifest) and structured data.
describe("SEO", () => {
  it("lists only public pages and blog posts in the sitemap, with absolute URLs", () => {
    const urls = sitemap().map((entry) => entry.url);
    expect(urls.length).toBe(PUBLIC_PAGES.length + POSTS.length);
    for (const url of urls) expect(url).toMatch(/^https?:\/\//);
    expect(urls.some((url) => url.includes("/dashboard") || url.includes("/api/"))).toBe(false);
  });

  it("keeps crawlers out of private areas and points to the sitemap", () => {
    const result = robots();
    expect(result.rules[0].disallow).toEqual(expect.arrayContaining(["/api/", "/dashboard", "/p/"]));
    expect(result.sitemap).toMatch(/\/sitemap\.xml$/);
  });

  it("has a web app manifest with icons", () => {
    expect(manifest().icons.length).toBeGreaterThan(0);
  });

  it("builds FAQ structured data from the same questions as the page", () => {
    const data = faqJsonLd(HOME_FAQ);
    expect(data["@type"]).toBe("FAQPage");
    expect(data.mainEntity).toHaveLength(HOME_FAQ.length);
    expect(data.mainEntity[0].acceptedAnswer.text).toBe(HOME_FAQ[0][1]);
  });

  it("reserves every public page path as an alias", () => {
    for (const { path } of PUBLIC_PAGES) {
      const word = path.slice(1);
      if (word) expect(isReserved(word), word).toBe(true);
    }
  });
});
