import { describe, expect, it } from "vitest";
import { addUtm, utmValue } from "@/lib/utm";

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
