import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import ComparePage from "@/components/ComparePage";
import { CHECKED_ON, COMETURL_ROWS, COMPARE_ROWS, COMPETITORS, comparePath, UNVERIFIED_LABEL } from "@/lib/compare";
import { isReserved } from "@/lib/reserved";
import { PUBLIC_PAGES, siteUrl } from "@/lib/site";

// Comparison pages (/compare, /compare/<slug>) and their data (lib/compare.js).
// No database: these only check the data and the pages' metadata.

const PAGES = [
  ["/compare", () => import("@/app/compare/page")],
  ["/compare/bitly", () => import("@/app/compare/bitly/page")],
  ["/compare/tinyurl", () => import("@/app/compare/tinyurl/page")],
  ["/compare/rebrandly", () => import("@/app/compare/rebrandly/page")],
  ["/compare/short-io", () => import("@/app/compare/short-io/page")],
];

describe("comparison data", () => {
  it("has a page for every competitor and a unique slug each", () => {
    const slugs = COMPETITORS.map((c) => c.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs.map(comparePath).sort()).toEqual(PAGES.slice(1).map(([path]) => path).sort());
  });

  it("gives every competitor row a sourced value, or marks it unverified", () => {
    for (const competitor of COMPETITORS) {
      expect(competitor.officialSite, competitor.slug).toMatch(/^https:\/\//);
      expect(competitor.checkedOn).toBe(CHECKED_ON);

      for (const { id } of COMPARE_ROWS) {
        const row = competitor.rows[id];
        const where = `${competitor.slug}.${id}`;
        expect(row, where).toBeDefined();
        expect(Array.isArray(row.facts), where).toBe(true);

        for (const fact of row.facts) {
          expect(fact.text?.trim().length, where).toBeGreaterThan(0);
          expect(() => new URL(fact.sourceUrl), where).not.toThrow();
          expect(new URL(fact.sourceUrl).protocol, where).toBe("https:");
        }

        // A row with no facts must say what we could not check.
        if (row.facts.length === 0) expect(row.unverified?.trim().length, where).toBeGreaterThan(0);
      }
    }
  });

  it("has CometURL text for every row", () => {
    for (const { id } of COMPARE_ROWS) {
      expect(COMETURL_ROWS[id]?.length, id).toBeGreaterThan(0);
    }
  });

  it("states CometURL's limitations plainly", () => {
    // Custom domains are on Pro and Business only (lib/plans.js customDomains).
    expect(COMETURL_ROWS.customDomains.join(" ")).toMatch(/not on free/i);
    expect(COMETURL_ROWS.team.join(" ")).toMatch(/not available/i);
    expect(COMETURL_ROWS.analytics.join(" ")).toMatch(/city is not shown/i);
  });
});

describe("comparison pages", () => {
  it("export a unique title, description and canonical URL", async () => {
    const titles = new Set();
    const descriptions = new Set();
    for (const [path, load] of PAGES) {
      const { metadata } = await load();
      expect(metadata.alternates.canonical, path).toBe(path);
      expect(metadata.openGraph.url, path).toBe(path);
      expect(metadata.description.length, path).toBeGreaterThan(50);
      titles.add(metadata.title);
      descriptions.add(metadata.description);
    }
    expect(titles.size).toBe(PAGES.length);
    expect(descriptions.size).toBe(PAGES.length);
  });

  it("are in the sitemap", () => {
    const paths = PUBLIC_PAGES.map((page) => page.path);
    const urls = sitemap().map((entry) => entry.url);
    for (const [path] of PAGES) {
      expect(paths, path).toContain(path);
      expect(urls, path).toContain(`${siteUrl()}${path}`);
    }
  });

  it("reserve 'compare' so nobody can take it as an alias", () => {
    expect(isReserved("compare")).toBe(true);
    expect(isReserved("Compare")).toBe(true);
  });

  it("render one H1, a source link per fact, the unverified label and no review data", () => {
    for (const competitor of COMPETITORS) {
      const html = renderToStaticMarkup(createElement(ComparePage, { competitor }));
      expect(html.match(/<h1/g), competitor.slug).toHaveLength(1);
      expect(html).toContain(`CometURL vs ${competitor.name}`);
      for (const { id } of COMPARE_ROWS) {
        for (const fact of competitor.rows[id].facts) {
          expect(html, fact.sourceUrl).toContain(`href="${fact.sourceUrl}"`);
        }
      }
      const hasUnverified = COMPARE_ROWS.some(({ id }) => competitor.rows[id].unverified);
      if (hasUnverified) expect(html).toContain(UNVERIFIED_LABEL);
      expect(html).toContain(`Sources (checked ${CHECKED_ON})`);
      expect(html).toMatch(/not affiliated/);
      // No ratings, reviews or FAQPage structured data.
      expect(html).not.toMatch(/AggregateRating|"Review"|FAQPage/);
    }
  });
});
