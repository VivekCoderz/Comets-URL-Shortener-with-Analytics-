import { describe, expect, it } from "vitest";
import { registrableDomain, scoreUrl } from "@/lib/riskScore";

// Link Guardian heuristics (lib/riskScore.js). Pure functions: no database.

const codes = (url, options) => scoreUrl(url, options).reasons.map((r) => r.code);

describe("registrableDomain", () => {
  it("keeps the part a person registers", () => {
    expect(registrableDomain("login.paypal.com.evil.xyz")).toBe("evil.xyz");
    expect(registrableDomain("www.iitd.ac.in")).toBe("iitd.ac.in");
    expect(registrableDomain("example.com")).toBe("example.com");
  });
});

describe("scoreUrl", () => {
  it("rates ordinary links low with no reasons", () => {
    for (const url of [
      "https://www.youtube.com/watch?v=abc",
      "https://example.com/fest-2026/register",
      "https://www.paypal.com/in/signin",
      "https://onlinesbi.sbi/",
    ]) {
      const result = scoreUrl(url);
      expect(result.level, url).toBe("low");
    }
  });

  it("catches brand impersonation on another domain", () => {
    const result = scoreUrl("https://paypal-login-secure-update.xyz/verify");
    expect(result.level).toBe("high");
    expect(codes("https://paypal-login-secure-update.xyz/verify")).toEqual(
      expect.arrayContaining(["BRAND_IMPERSONATION", "RISKY_TLD", "LURE_WORDS", "HYPHENS"]),
    );
    expect(result.reasons.find((r) => r.code === "BRAND_IMPERSONATION").text).toContain("paypal.com");
  });

  it("does not flag the brand's own subdomains", () => {
    expect(codes("https://accounts.google.com/signin")).not.toContain("BRAND_IMPERSONATION");
    expect(codes("https://pay.amazon.in/")).not.toContain("BRAND_IMPERSONATION");
  });

  it("flags IP hosts, punycode, odd ports, downloads and nested URLs", () => {
    expect(codes("http://8.8.8.8/x")).toEqual(expect.arrayContaining(["IP_HOST", "NO_HTTPS"]));
    expect(codes("https://xn--pypal-4ve.com/")).toContain("PUNYCODE");
    expect(codes("https://example.com:8443/")).toContain("ODD_PORT");
    expect(codes("https://example.com/setup.apk")).toContain("DOWNLOAD");
    expect(codes("https://example.com/out?url=https%3A%2F%2Fevil.test")).toContain("NESTED_URL");
  });

  it("is always 100 / high when Safe Browsing says unsafe", () => {
    const result = scoreUrl("https://example.com/", { safetyStatus: "unsafe" });
    expect(result.score).toBe(100);
    expect(result.level).toBe("high");
  });

  it("caps the score at 100", () => {
    const result = scoreUrl("http://paypal-secure-login-verify-account.top:8080/update/wallet.exe?next=https://x.test");
    expect(result.score).toBe(100);
  });
});
