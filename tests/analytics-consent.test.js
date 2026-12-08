import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildContentSecurityPolicy } from "@/lib/csp";
import { getEnv } from "@/lib/env";

// Optional Google Analytics with consent (lib/analytics.js, lib/csp.mjs,
// lib/env.js). These tests run in Node, so the browser parts (window,
// localStorage, document.cookie) are small stand-ins made here.

const GA_ID = "G-TEST1234AB";
const GA_HOSTS = ["https://www.googletagmanager.com", "https://*.google-analytics.com", "https://*.analytics.google.com"];
const originalGaId = process.env.NEXT_PUBLIC_GA_ID;

// A tiny browser: window with dataLayer, localStorage and a cookie jar that
// records every write (so we can see which cookies were deleted).
function fakeBrowser({ stored = null, cookies = "" } = {}) {
  const store = new Map(stored === null ? [] : [["cometurl-consent", stored]]);
  const cookieWrites = [];
  globalThis.window = {
    location: { origin: "https://example.test", hostname: "app.example.test" },
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {},
  };
  globalThis.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
  };
  globalThis.document = {
    title: "Pricing · CometURL",
    referrer: "https://news.example.org/some/article?id=7",
    get cookie() {
      return cookies;
    },
    set cookie(value) {
      cookieWrites.push(value);
    },
  };
  return { store, cookieWrites };
}

// dataLayer holds `arguments` objects; turn them into plain arrays.
const commands = () => (globalThis.window.dataLayer ?? []).map((entry) => Array.from(entry));

let analytics;
beforeEach(async () => {
  // Fresh module each time: lib/analytics.js remembers "consent given".
  vi.resetModules();
  analytics = await import("@/lib/analytics");
});

afterEach(() => {
  delete globalThis.window;
  delete globalThis.localStorage;
  delete globalThis.document;
  if (originalGaId === undefined) delete process.env.NEXT_PUBLIC_GA_ID;
  else process.env.NEXT_PUBLIC_GA_ID = originalGaId;
});

describe("track() is a no-op without consent or an id", () => {
  it("does nothing on the server (no window)", () => {
    process.env.NEXT_PUBLIC_GA_ID = GA_ID;
    expect(analytics.track("link_copied")).toBe(false);
    expect(analytics.sendPageView("/")).toBe(false);
  });

  it("does nothing in a browser that has not answered", () => {
    process.env.NEXT_PUBLIC_GA_ID = GA_ID;
    fakeBrowser();
    expect(analytics.track("link_copied")).toBe(false);
    expect(globalThis.window.gtag).toBeUndefined();
    expect(globalThis.window.dataLayer).toBeUndefined();
  });

  it("does nothing after Reject", () => {
    process.env.NEXT_PUBLIC_GA_ID = GA_ID;
    fakeBrowser({ stored: JSON.stringify(analytics.makeConsent(false)) });
    expect(analytics.track("link_copied")).toBe(false);
    expect(globalThis.window.dataLayer).toBeUndefined();
  });

  it("does nothing when NEXT_PUBLIC_GA_ID is not set, even after Accept", () => {
    delete process.env.NEXT_PUBLIC_GA_ID;
    fakeBrowser({ stored: JSON.stringify(analytics.makeConsent(true)) });
    expect(analytics.gaMeasurementId()).toBeNull();
    expect(analytics.grantAnalytics(analytics.gaMeasurementId())).toBe(false);
    expect(analytics.track("link_copied")).toBe(false);
    expect(globalThis.window.dataLayer).toBeUndefined();
  });
});

describe("after Accept", () => {
  it("sets Consent Mode defaults to denied first, then grants analytics only", () => {
    process.env.NEXT_PUBLIC_GA_ID = GA_ID;
    fakeBrowser({ stored: JSON.stringify(analytics.makeConsent(true)) });
    expect(analytics.grantAnalytics(GA_ID)).toBe(true);

    const sent = commands();
    expect(sent[0]).toEqual([
      "consent",
      "default",
      { analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" },
    ]);
    expect(sent[1]).toEqual(["consent", "update", { analytics_storage: "granted" }]);
    const config = sent.find((command) => command[0] === "config");
    expect(config[1]).toBe(GA_ID);
    expect(config[2]).toMatchObject({ send_page_view: false, allow_google_signals: false });
    // Nothing about the user: no user_id anywhere.
    expect(JSON.stringify(sent)).not.toContain("user_id");
  });

  it("switches on by itself when the saved answer is Accept", () => {
    process.env.NEXT_PUBLIC_GA_ID = GA_ID;
    fakeBrowser({ stored: JSON.stringify(analytics.makeConsent(true)) });
    expect(analytics.track("dashboard_view")).toBe(true);
    expect(commands().at(-1)).toEqual(["event", "dashboard_view", {}]);
  });

  it("sets a cleaned page address before the first event on a full page load", () => {
    process.env.NEXT_PUBLIC_GA_ID = GA_ID;
    fakeBrowser({ stored: JSON.stringify(analytics.makeConsent(true)) });
    const secret = `secret-${Date.now()}`;
    Object.assign(globalThis.window.location, {
      pathname: `/dashboard/links/${secret}`,
      href: `https://example.test/dashboard/links/${secret}?q=${secret}`,
    });
    globalThis.document.referrer = `https://news.example.org/${secret}?q=${secret}`;

    expect(analytics.track("dashboard_view")).toBe(true);
    const sent = commands();
    expect(JSON.stringify(sent)).not.toContain(secret);

    const setIndex = sent.findIndex((command) => command[0] === "set");
    const eventIndex = sent.findIndex((command) => command[0] === "event");
    expect(setIndex).toBeGreaterThanOrEqual(0);
    expect(setIndex).toBeLessThan(eventIndex);
    expect(setIndex).toBeLessThan(sent.findIndex((command) => command[0] === "config"));
    expect(sent[setIndex][1]).toEqual({
      page_location: "https://example.test/dashboard/links/[id]",
      page_title: "CometURL",
      page_referrer: "https://news.example.org",
    });
  });

  it("sends only allowed events and parameters", () => {
    process.env.NEXT_PUBLIC_GA_ID = GA_ID;
    fakeBrowser({ stored: JSON.stringify(analytics.makeConsent(true)) });

    expect(
      analytics.track("url_shortened", {
        source: "home",
        has_alias: true,
        longUrl: "https://secret.example.com/x",
        code: "abc123",
        email: "someone@example.com",
      }),
    ).toBe(true);
    expect(commands().at(-1)).toEqual(["event", "url_shortened", { source: "home", has_alias: true }]);

    // Unknown events are dropped completely.
    const before = commands().length;
    expect(analytics.track("purchase", { value: 10 })).toBe(false);
    expect(analytics.track("__proto__")).toBe(false);
    expect(commands().length).toBe(before);

    // Values outside the list are dropped, the event still goes.
    analytics.track("upgrade_cta_click", { plan: "enterprise" });
    expect(commands().at(-1)).toEqual(["event", "upgrade_cta_click", {}]);
    analytics.track("plan_changed", { plan: "pro" });
    expect(commands().at(-1)).toEqual(["event", "plan_changed", { plan: "pro" }]);
  });

  it("sends page views with a cleaned address and the referrer's domain only", () => {
    process.env.NEXT_PUBLIC_GA_ID = GA_ID;
    fakeBrowser({ stored: JSON.stringify(analytics.makeConsent(true)) });
    analytics.sendPageView("/pricing?ref=abc");
    const [, setParams] = commands().at(-2);
    expect(setParams).toEqual({
      page_location: "https://example.test/pricing",
      page_title: "Pricing · CometURL",
      page_referrer: "https://news.example.org",
    });
    expect(commands().at(-1)).toEqual(["event", "page_view"]);

    analytics.sendPageView("/p/secret-code");
    expect(commands().at(-2)[1]).toMatchObject({ page_location: "https://example.test/other", page_title: "CometURL" });
  });

  it("Reject later stops events, denies consent and deletes _ga cookies", () => {
    process.env.NEXT_PUBLIC_GA_ID = GA_ID;
    const { cookieWrites } = fakeBrowser({
      stored: JSON.stringify(analytics.makeConsent(true)),
      cookies: "_ga=GA1.1.1; _ga_TEST1234AB=GS1.1; _gid=x; theme=dark",
    });
    expect(analytics.track("link_copied")).toBe(true);

    analytics.saveConsent(false);
    analytics.denyAnalytics(GA_ID);

    expect(commands().at(-1)).toEqual(["consent", "update", { analytics_storage: "denied" }]);
    expect(globalThis.window[`ga-disable-${GA_ID}`]).toBe(true);
    expect(analytics.track("link_copied")).toBe(false);

    const deleted = new Set(cookieWrites.map((write) => write.split("=")[0]));
    expect(deleted).toEqual(new Set(["_ga", "_ga_TEST1234AB", "_gid"]));
    expect(cookieWrites.every((write) => write.includes("Max-Age=0"))).toBe(true);
    expect(cookieWrites).toContain("_ga=; Max-Age=0; path=/; domain=.example.test");
  });
});

describe("cleanEvent / cleanPath", () => {
  it("keeps only listed names and values", () => {
    expect(analytics.cleanEvent("nope")).toBeNull();
    expect(analytics.cleanEvent("sign_up", { method: "google", email: "a@b.c" })).toEqual({
      name: "sign_up",
      params: { method: "google" },
    });
    expect(analytics.cleanEvent("login", { method: "password" }).params).toEqual({});
    expect(analytics.cleanEvent("url_shortened", { source: "bulk", has_alias: "yes" }).params).toEqual({ source: "bulk" });
  });

  it("never sends short codes or query strings in page addresses", () => {
    expect(analytics.cleanPath("/")).toBe("/");
    expect(analytics.cleanPath("/pricing/")).toBe("/pricing");
    expect(analytics.cleanPath("/expired?code=abc")).toBe("/expired");
    expect(analytics.cleanPath("/blog/how-to-shorten-a-link")).toBe("/blog/how-to-shorten-a-link");
    expect(analytics.cleanPath("/dashboard/links/665f1c2b9a")).toBe("/dashboard/links/[id]");
    expect(analytics.cleanPath("/dashboard/links/bulk")).toBe("/dashboard/links/bulk");
    expect(analytics.cleanPath("/abc123")).toBe("/other");
    expect(analytics.cleanPath("/p/abc123")).toBe("/other");
  });
});

describe("saved consent (localStorage)", () => {
  it("stores { v, analytics, at } and reads it back", () => {
    const { store } = fakeBrowser();
    expect(analytics.parseConsent(analytics.readConsentRaw())).toBeNull();
    analytics.saveConsent(true);
    const saved = JSON.parse(store.get(analytics.CONSENT_KEY));
    expect(saved).toMatchObject({ v: analytics.CONSENT_VERSION, analytics: true });
    expect(Number.isNaN(Date.parse(saved.at))).toBe(false);
    expect(analytics.parseConsent(analytics.readConsentRaw())).toMatchObject({ analytics: true });
  });

  it("treats broken, old or strange values as 'not asked yet'", () => {
    const at = new Date().toISOString();
    expect(analytics.parseConsent(null)).toBeNull();
    expect(analytics.parseConsent("")).toBeNull();
    expect(analytics.parseConsent("{not json")).toBeNull();
    expect(analytics.parseConsent("true")).toBeNull();
    expect(analytics.parseConsent("null")).toBeNull();
    expect(analytics.parseConsent(JSON.stringify({ v: 0, analytics: true, at }))).toBeNull();
    expect(analytics.parseConsent(JSON.stringify({ v: 2, analytics: true, at }))).toBeNull();
    expect(analytics.parseConsent(JSON.stringify({ v: 1, analytics: "yes", at }))).toBeNull();
    expect(analytics.parseConsent(JSON.stringify({ v: 1, analytics: false, at }))).toEqual({ v: 1, analytics: false, at });
  });

  it("survives blocked storage", () => {
    fakeBrowser();
    globalThis.localStorage = {
      getItem() {
        throw new Error("blocked");
      },
      setItem() {
        throw new Error("blocked");
      },
    };
    expect(analytics.readConsentRaw()).toBeNull();
    expect(analytics.saveConsent(false)).toMatchObject({ analytics: false });
  });
});

describe("banner and footer link", () => {
  const render = async (name) => {
    vi.resetModules();
    const banner = await import("@/components/ConsentBanner");
    return renderToStaticMarkup(createElement(name === "default" ? banner.default : banner[name]));
  };

  it("show nothing when NEXT_PUBLIC_GA_ID is not set", async () => {
    delete process.env.NEXT_PUBLIC_GA_ID;
    expect(await render("default")).toBe("");
    expect(await render("CookieSettingsButton")).toBe("");
  });

  it("with an id: the footer gets 'Cookie settings', the bar waits for the browser", async () => {
    process.env.NEXT_PUBLIC_GA_ID = GA_ID;
    expect(await render("CookieSettingsButton")).toContain("Cookie settings");
    // On the server the saved answer is unknown, so no bar and no Google script.
    const html = await render("default");
    expect(html).not.toContain("googletagmanager");
    expect(html).not.toContain("Accept");
  });
});

describe("Content-Security-Policy", () => {
  const directive = (csp, name) => csp.split("; ").find((part) => part.startsWith(`${name} `));

  it("has no Google hosts when GA is off", () => {
    const csp = buildContentSecurityPolicy({ gaEnabled: false });
    for (const host of GA_HOSTS) expect(csp).not.toContain(host);
    expect(directive(csp, "connect-src")).toBe("connect-src 'self'");
  });

  it("allows the Google Analytics hosts when GA is on", () => {
    const csp = buildContentSecurityPolicy({ gaEnabled: true });
    expect(directive(csp, "script-src")).toContain("https://www.googletagmanager.com");
    expect(directive(csp, "script-src")).not.toContain("google-analytics.com");
    for (const host of GA_HOSTS) {
      expect(directive(csp, "connect-src")).toContain(host);
      expect(directive(csp, "img-src")).toContain(host);
    }
    // The rest stays as strict as before.
    expect(directive(csp, "default-src")).toBe("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
  });

  it("next.config.mjs adds them only when NEXT_PUBLIC_GA_ID is set", async () => {
    const cspFromConfig = async () => {
      vi.resetModules();
      const { default: nextConfig } = await import("../next.config.mjs");
      const [{ headers }] = await nextConfig.headers();
      return headers.find((header) => header.key === "Content-Security-Policy").value;
    };

    delete process.env.NEXT_PUBLIC_GA_ID;
    expect(await cspFromConfig()).not.toContain("googletagmanager");

    process.env.NEXT_PUBLIC_GA_ID = GA_ID;
    const csp = await cspFromConfig();
    for (const host of GA_HOSTS) expect(directive(csp, "connect-src")).toContain(host);
  });
});

describe("NEXT_PUBLIC_GA_ID validation", () => {
  it("accepts a G- id and treats empty as not set", () => {
    process.env.NEXT_PUBLIC_GA_ID = GA_ID;
    expect(getEnv({ publicOnly: true }).NEXT_PUBLIC_GA_ID).toBe(GA_ID);
    expect(getEnv().NEXT_PUBLIC_GA_ID).toBe(GA_ID);

    process.env.NEXT_PUBLIC_GA_ID = "";
    expect(getEnv({ publicOnly: true }).NEXT_PUBLIC_GA_ID).toBeUndefined();
    expect(getEnv().NEXT_PUBLIC_GA_ID).toBeUndefined();
  });

  it("rejects ids that are not GA4 measurement ids", () => {
    for (const bad of ["UA-12345-1", "G-abc123", "G-12", "GTM-ABCDE", "G-ABCD EF"]) {
      process.env.NEXT_PUBLIC_GA_ID = bad;
      expect(() => getEnv({ publicOnly: true }), bad).toThrow(/NEXT_PUBLIC_GA_ID/);
      expect(() => getEnv(), bad).toThrow(/NEXT_PUBLIC_GA_ID/);
    }
  });
});
