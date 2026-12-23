import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import manifest from "@/app/manifest";
import Breadcrumbs from "@/components/Breadcrumbs";
import { isReserved } from "@/lib/reserved";
import { POSTS } from "@/lib/blog";
import * as site from "@/lib/site";
import { breadcrumbJsonLd, PUBLIC_PAGES, siteUrl } from "@/lib/site";

// SEO: page metadata, robots.txt, sitemap.xml, manifest and structured data.

// Public pages that should be found in search, with their exported metadata.
const INDEXABLE = [
  ["/", () => import("@/app/page")],
  ["/hi", () => import("@/app/hi/page")],
  ["/sample-analytics", () => import("@/app/sample-analytics/page")],
  ["/features", () => import("@/app/features/page")],
  ["/pricing", () => import("@/app/pricing/page")],
  ["/docs", () => import("@/app/docs/page")],
  ["/qr-code-generator", () => import("@/app/qr-code-generator/page")],
  ["/whatsapp-link-shortener", () => import("@/app/whatsapp-link-shortener/page")],
  ["/instagram-bio-link", () => import("@/app/instagram-bio-link/page")],
  ["/bitly-alternative", () => import("@/app/bitly-alternative/page")],
  ["/link-chhota-kaise-kare", () => import("@/app/link-chhota-kaise-kare/page")],
  ["/privacy", () => import("@/app/privacy/page")],
  ["/terms", () => import("@/app/terms/page")],
  ["/acceptable-use", () => import("@/app/acceptable-use/page")],
  ["/report", () => import("@/app/report/page")],
  ["/signup", () => import("@/app/(auth)/signup/layout")],
];

// Pages that must stay out of search results.
const NOT_INDEXED = [
  ["/login", () => import("@/app/(auth)/login/layout")],
  ["/dashboard", () => import("@/app/dashboard/layout")],
  ["/p/[code]", () => import("@/app/p/[code]/page")],
  ["/expired", () => import("@/app/expired/page")],
  ["/unsafe", () => import("@/app/unsafe/page")],
  ["/link-not-found", () => import("@/app/link-not-found/page")],
  ["/link-scheduled", () => import("@/app/link-scheduled/page")],
];

describe("page metadata", () => {
  it("gives every public page its own title, description, canonical and social preview", async () => {
    const titles = new Set();
    const descriptions = new Set();

    for (const [path, load] of INDEXABLE) {
      const { metadata } = await load();
      expect(metadata.title, path).toEqual(expect.any(String));
      // Google cuts titles after about 60 characters.
      expect(metadata.title.length, `${path}: ${metadata.title}`).toBeLessThanOrEqual(60);
      expect(metadata.description?.length, path).toBeGreaterThan(50);
      expect(metadata.alternates.canonical, path).toBe(path);
      expect(metadata.robots, path).toBeUndefined();

      // Next.js replaces (doesn't merge) the layout's openGraph / twitter, so
      // each page must carry the full set, picture included.
      expect(metadata.openGraph).toMatchObject({ url: path, title: metadata.title, siteName: "CometURL", type: "website" });
      expect(metadata.openGraph.images[0].url).toBe("/assets/og-image.png");
      expect(metadata.twitter).toMatchObject({ card: "summary_large_image", title: metadata.title });
      expect(metadata.twitter.images).toHaveLength(1);

      titles.add(metadata.title);
      descriptions.add(metadata.description);
    }

    expect(titles.size).toBe(INDEXABLE.length);
    expect(descriptions.size).toBe(INDEXABLE.length);
  });

  it("marks the Hindi page as Hindi for social previews", async () => {
    const { metadata } = await import("@/app/link-chhota-kaise-kare/page");
    expect(metadata.openGraph.locale).toBe("hi_IN");
  });

  it("keeps login, dashboard, password and status pages out of search results", async () => {
    for (const [path, load] of NOT_INDEXED) {
      const { metadata } = await load();
      expect(metadata.robots?.index, path).toBe(false);
    }
  });
});

describe("robots.txt and sitemap.xml", () => {
  it("lists only indexable public pages, with absolute URLs and a last-modified date", () => {
    const entries = sitemap();
    // Every public page plus every blog post.
    expect(entries.length).toBe(PUBLIC_PAGES.length + POSTS.length);
    for (const entry of entries) {
      expect(entry.url).toMatch(/^https?:\/\//);
      expect(entry.lastModified).toBeInstanceOf(Date);
      expect(Number.isNaN(entry.lastModified.getTime()), entry.url).toBe(false);
    }
    const urls = entries.map((entry) => entry.url);
    expect(urls.some((url) => url.includes("/dashboard") || url.includes("/api/") || url.endsWith("/login"))).toBe(false);
    expect(urls).toContain(`${siteUrl()}/signup`);
  });

  it("has every indexable page from the metadata test in the sitemap", () => {
    const paths = PUBLIC_PAGES.map((page) => page.path);
    for (const [path] of INDEXABLE) expect(paths).toContain(path);
  });

  it("keeps crawlers out of private areas and points to the sitemap", () => {
    const result = robots();
    expect(result.rules[0].disallow).toEqual(expect.arrayContaining(["/api/", "/dashboard", "/p/"]));
    // /login is noindex, not blocked: Google must be able to read the noindex.
    expect(result.rules[0].disallow).not.toContain("/login");
    expect(result.sitemap).toBe(`${siteUrl()}/sitemap.xml`);
  });

  it("has a web app manifest with icons", () => {
    expect(manifest().icons.length).toBeGreaterThan(0);
  });

  it("reserves every public page path as an alias", () => {
    for (const { path } of PUBLIC_PAGES) {
      // Only the first part can clash with an alias (aliases have no "/"):
      // "compare" covers /compare/bitly.
      const word = path.slice(1).split("/")[0];
      if (word) expect(isReserved(word), word).toBe(true);
    }
  });
});

describe("breadcrumbs", () => {
  const items = [
    { name: "Home", path: "/" },
    { name: "Pricing", path: "/pricing" },
  ];

  it("builds BreadcrumbList structured data with full URLs", () => {
    expect(breadcrumbJsonLd(items)).toEqual({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: siteUrl() },
        { "@type": "ListItem", position: 2, name: "Pricing", item: `${siteUrl()}/pricing` },
      ],
    });
  });

  it("renders an accessible trail plus the same data as JSON-LD", () => {
    const html = renderToStaticMarkup(createElement(Breadcrumbs, { items }));
    expect(html).toContain('<nav aria-label="Breadcrumb"');
    expect(html).toContain('href="/"');
    // The current page is plain text, marked as the current page.
    expect(html).toContain('<span aria-current="page"');
    expect(html).not.toContain('href="/pricing"');

    const json = html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1];
    expect(JSON.parse(json)).toEqual(breadcrumbJsonLd(items));
  });
});

describe("structured data", () => {
  it("describes the brand, the site and the free app", () => {
    expect(site.organizationJsonLd()).toMatchObject({ "@type": "Organization", name: "CometURL", url: siteUrl(), sameAs: site.SOCIAL_LINKS.map((account) => account.url) });
    expect(site.websiteJsonLd()).toMatchObject({ "@type": "WebSite", url: siteUrl() });
    const app = site.appJsonLd({ path: "/qr-code-generator" });
    expect(app).toMatchObject({ "@type": "WebApplication", url: `${siteUrl()}/qr-code-generator` });
    // Only the free offer; no ratings or reviews we can't back up.
    expect(app.offers).toEqual({ "@type": "Offer", price: "0", priceCurrency: "INR" });
    expect(app.aggregateRating).toBeUndefined();
    expect(app.review).toBeUndefined();
  });

  it("has no FAQPage or HowTo structured data left anywhere", () => {
    expect(site.faqJsonLd).toBeUndefined();
    expect(site.howToJsonLd).toBeUndefined();

    // Look through the source of every page and component.
    const files = [];
    const walk = (dir) => {
      for (const name of readdirSync(dir)) {
        const file = join(dir, name);
        if (statSync(file).isDirectory()) walk(file);
        else if (/\.(js|jsx)$/.test(name)) files.push(file);
      }
    };
    ["app", "components", "lib"].forEach(walk);

    for (const file of files) {
      const source = readFileSync(file, "utf8");
      expect(source, file).not.toMatch(/["']@type["']\s*:\s*["'](FAQPage|HowTo|HowToStep)["']/);
    }
  });
});
