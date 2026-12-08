import { describe, expect, it } from "vitest";
import { addUtm, buildUtmUrl, utmValue } from "@/lib/utm";

// UTM builder (lib/utm.js) used by the "Create a short link" form.
describe("addUtm", () => {
  it("adds tags, keeps other parameters and the fragment", () => {
    expect(addUtm("https://example.com/a?id=1#top", { source: "Instagram", medium: "social", campaign: "Geeta Fest 2026" })).toBe(
      "https://example.com/a?id=1&utm_source=instagram&utm_medium=social&utm_campaign=geeta-fest-2026#top",
    );
  });

  it("replaces old utm values and skips empty fields", () => {
    expect(addUtm("https://example.com/?utm_source=old", { source: "new", medium: "  " })).toBe("https://example.com/?utm_source=new");
  });

  it("cleans values", () => {
    expect(utmValue("  Hello, World!! ")).toBe("hello-world");
    expect(utmValue(undefined)).toBe("");
  });
});

// The /utm-link-builder page (components/UtmLinkBuilder.jsx).
describe("buildUtmUrl", () => {
  it("adds all five UTM tags in the standard order", () => {
    expect(
      buildUtmUrl(" https://example.com/sale ", {
        source: "Instagram",
        medium: "social",
        campaign: "Diwali Sale 2026",
        term: "running shoes",
        content: "Story Link",
      }),
    ).toBe(
      "https://example.com/sale?utm_source=instagram&utm_medium=social&utm_campaign=diwali-sale-2026&utm_term=running-shoes&utm_content=story-link",
    );
  });

  it("returns the plain URL when no tags are filled in", () => {
    expect(buildUtmUrl("https://example.com/a?id=1", {})).toBe("https://example.com/a?id=1");
  });

  it("returns null for addresses that are not full http(s) links", () => {
    expect(buildUtmUrl("example.com", { source: "x" })).toBeNull();
    expect(buildUtmUrl("", { source: "x" })).toBeNull();
    expect(buildUtmUrl(undefined, {})).toBeNull();
    expect(buildUtmUrl("javascript:alert(1)", { source: "x" })).toBeNull();
    expect(buildUtmUrl("ftp://example.com/file", { source: "x" })).toBeNull();
  });
});
