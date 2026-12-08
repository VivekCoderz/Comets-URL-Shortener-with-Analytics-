import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { isPrivateHost } from "@/lib/urlRules";
import { longUrlSchema } from "@/lib/validators";
import { clientIp } from "@/lib/rateLimit";
import { buildClickEvent } from "@/lib/clickEvent";

// Network hardening (security review, two LOW findings):
//   1. IPv6 addresses that carry a private IPv4 inside them must be refused.
//   2. clientIp trusts x-real-ip (set by Vercel) before x-forwarded-for.
// Pure functions only: no MongoDB or Redis needed.

// What new URL() turns the host into, so we test the same text the validator sees.
const hostOf = (url) => new URL(url).hostname;

describe("IPv6 forms that hide a private IPv4", () => {
  beforeAll(() => vi.stubEnv("NEXT_PUBLIC_BASE_URL", "https://short.example"));
  afterAll(() => vi.unstubAllEnvs());

  it.each([
    ["NAT64 loopback (hex)", "http://[64:ff9b::7f00:1]/"],
    ["NAT64 loopback (dotted)", "http://[64:ff9b::127.0.0.1]/"],
    ["NAT64 home router", "http://[64:ff9b::192.168.1.1]/"],
    ["NAT64 cloud metadata", "http://[64:ff9b::a9fe:a9fe]/"],
    ["6to4 loopback", "http://[2002:7f00:1::]/"],
    ["6to4 home router", "http://[2002:c0a8:101::]/"],
    ["6to4 10.x with a host part", "http://[2002:a00:5::1]/"],
    ["IPv4-compatible loopback", "http://[::127.0.0.1]/"],
    ["IPv4-compatible private 10.x", "http://[::10.0.0.5]/"],
    ["IPv4-mapped loopback", "http://[::ffff:127.0.0.1]/"],
    ["IPv4-mapped written in full", "http://[0:0:0:0:0:ffff:7f00:1]/"],
    ["IPv6 loopback", "http://[::1]/"],
    ["IPv6 unspecified", "http://[::]/"],
    ["IPv6 loopback written in full", "http://[0:0:0:0:0:0:0:1]/"],
    ["unique local", "http://[fd00::1]/"],
    ["link-local", "http://[fe80::1]/"],
  ])("refuses %s", (_name, url) => {
    expect(isPrivateHost(hostOf(url))).toBe(true);
    expect(longUrlSchema.safeParse(url).success).toBe(false);
  });

  it.each([
    ["public IPv6", "http://[2606:4700:4700::1111]/"],
    ["public IPv6 in full", "http://[2001:4860:4860:0:0:0:0:8888]/"],
    ["NAT64 public IPv4", "http://[64:ff9b::808:808]/"],
    ["6to4 public IPv4", "http://[2002:808:808::1]/"],
    ["IPv4-mapped public", "http://[::ffff:8.8.8.8]/"],
    ["normal host", "https://example.com/path"],
    ["public IPv4", "http://8.8.8.8/"],
  ])("still accepts %s", (_name, url) => {
    expect(isPrivateHost(hostOf(url))).toBe(false);
    expect(longUrlSchema.safeParse(url).success).toBe(true);
  });

  it("also works on raw text that new URL() did not touch", () => {
    expect(isPrivateHost("[64:ff9b::127.0.0.1]")).toBe(true);
    expect(isPrivateHost("::192.168.0.1")).toBe(true);
    expect(isPrivateHost("2002:7f00:0001::")).toBe(true);
    expect(isPrivateHost("[2606:4700::1111]")).toBe(false);
  });
});

describe("clientIp", () => {
  const request = (headers) => new Request("https://short.example/abc", { headers });

  it("prefers x-real-ip over x-forwarded-for", () => {
    const req = request({ "x-real-ip": "203.0.113.7", "x-forwarded-for": "198.51.100.1, 10.0.0.1" });
    expect(clientIp(req)).toBe("203.0.113.7");
  });

  it("falls back to the first x-forwarded-for value", () => {
    expect(clientIp(request({ "x-forwarded-for": " 198.51.100.1 , 10.0.0.1" }))).toBe("198.51.100.1");
  });

  it("ignores an empty x-real-ip", () => {
    expect(clientIp(request({ "x-real-ip": "  ", "x-forwarded-for": "198.51.100.2" }))).toBe("198.51.100.2");
  });

  it('returns "unknown" with no headers', () => {
    expect(clientIp(request({}))).toBe("unknown");
  });

  it("click events use the same rule (and empty string when there is no IP)", () => {
    const link = { id: "abc123", code: "abc" };
    const both = request({ "x-real-ip": "203.0.113.9", "x-forwarded-for": "198.51.100.3" });
    expect(buildClickEvent(both, link).ip).toBe("203.0.113.9");
    expect(buildClickEvent(request({ "x-forwarded-for": "198.51.100.4, 10.0.0.1" }), link).ip).toBe("198.51.100.4");
    expect(buildClickEvent(request({}), link).ip).toBe("");
  });
});
