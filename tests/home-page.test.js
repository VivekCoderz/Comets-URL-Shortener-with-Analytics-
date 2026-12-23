import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import HomeTools from "@/components/home/HomeTools";
import LandingSections from "@/components/home/LandingSections";
import { HOME_FAQ, HOME_FAQ_HI } from "@/lib/faq";
import { HOME_TEXT } from "@/lib/homeText";
import { PLANS } from "@/lib/plans";
import { PUBLIC_PAGES } from "@/lib/site";
import { TESTIMONIALS } from "@/lib/testimonials";

// The home page in English and Hindi (lib/homeText.js).

// { a: { b: "x" }, c: ["y"] } → ["a.b", "c.0"]. Text that only exists in Hindi is left out.
const HINDI_ONLY = ["header.nav", "pricing.features", "form.urlError", "hero.words"];
function keys(value, path = "") {
  if (HINDI_ONLY.includes(path)) return [];
  if (typeof value !== "object") return [path];
  return Object.entries(value).flatMap(([key, child]) => keys(child, path ? `${path}.${key}` : key));
}

const render = (lang) => renderToStaticMarkup(createElement(LandingSections, { user: null, lang }));

describe("home page text", () => {
  it("has every English text in Hindi too", () => {
    expect(keys(HOME_TEXT.hi)).toEqual(keys(HOME_TEXT.en));
    expect(HOME_FAQ_HI).toHaveLength(HOME_FAQ.length);
  });

  it("has a Hindi line for every plan feature", () => {
    for (const plan of Object.values(PLANS)) {
      for (const feature of plan.features) expect(HOME_TEXT.hi.pricing.features, feature).toHaveProperty([feature]);
    }
  });

  it("links only to pages that exist", () => {
    const paths = PUBLIC_PAGES.map((page) => page.path);
    for (const { audience, tools } of Object.values(HOME_TEXT)) {
      for (const { link } of audience.items) expect(paths).toContain(link[1]);
      for (const { guide } of [tools.qr, tools.whatsapp, tools.review]) expect(paths).toContain(guide[1]);
    }
  });
});

describe("home page sections", () => {
  it.each(["en", "hi"])("shows who it is for, not the technical numbers (%s)", (lang) => {
    const html = render(lang);
    for (const { title } of HOME_TEXT[lang].audience.items) expect(html).toContain(title);
    expect(html).not.toContain("Raw IPs stored");
    expect(html).not.toContain("API endpoints");
  });

  it("shows testimonials only when there are real ones", () => {
    expect(render("en").includes(HOME_TEXT.en.testimonials.title)).toBe(TESTIMONIALS.length > 0);
  });
});

describe("tabs above the box", () => {
  const tools = (props) => renderToStaticMarkup(createElement(HomeTools, { lang: "en", source: "home", ...props }));

  it("shows the four tools on the home page and starts with the short link", () => {
    const html = tools({ tabs: true });
    expect(html.match(/aria-pressed="(true|false)"/g)).toEqual(['aria-pressed="true"', ...Array(3).fill('aria-pressed="false"')]);
    expect(html).toContain('name="longUrl"');
  });

  it("keeps the plain form on the landing pages", () => {
    const html = tools({ tabs: false });
    expect(html).not.toContain("aria-pressed");
    expect(html).toContain("Shorten ⚡");
  });
});
