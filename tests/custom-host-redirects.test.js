import { describe, expect, it } from "vitest";
import { customHostRedirects, mainHostPattern, SITE_PAGE_WORDS } from "@/lib/customHostRedirects.mjs";

// Our pages on someone's custom domain go to the main site (next.config.mjs).

describe("customHostRedirects", () => {
  const rules = customHostRedirects("https://cometurl.vercel.app");
  const matchesMain = (host) => new RegExp(`^${mainHostPattern("https://cometurl.vercel.app")}$`).test(host);

  it("only runs on hosts that are not ours", () => {
    expect(matchesMain("cometurl.vercel.app")).toBe(true);
    expect(matchesMain("cometurl-git-feature.vercel.app")).toBe(true);
    expect(matchesMain("localhost:3000")).toBe(true);
    expect(matchesMain("go.brand.com")).toBe(false);
    expect(matchesMain("cometurl.vercel.app.evil.com")).toBe(false);
    expect(rules.every((rule) => rule.missing?.[0]?.type === "host" && rule.permanent === false)).toBe(true);
  });

  it("sends our pages to the main site", () => {
    expect(rules).toContainEqual(expect.objectContaining({ source: "/pricing", destination: "https://cometurl.vercel.app/pricing" }));
    expect(rules).toContainEqual(expect.objectContaining({ source: "/blog/:path*", destination: "https://cometurl.vercel.app/blog/:path*" }));
    expect(SITE_PAGE_WORDS).toEqual(expect.arrayContaining(["login", "dashboard", "compare", "preview"]));
  });

  it("keeps what a short-link visitor needs on the custom domain", () => {
    for (const word of ["p", "expired", "unsafe", "link-not-found", "link-scheduled", "api", "_next"]) {
      expect(SITE_PAGE_WORDS).not.toContain(word);
    }
  });

  it("adds nothing without a base URL", () => {
    expect(customHostRedirects(undefined)).toEqual([]);
  });
});
