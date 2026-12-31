import { describe, expect, it } from "vitest";
import {
  annualPriceInPhase,
  canJoinPaidPlan,
  OFFER,
  offerPhase,
  offerSummary,
  percentOff,
  PLANS,
  priceInPhase,
} from "@/lib/plans";

// The dated launch offer and introductory price (lib/plans.js, OFFER).
// Times are India time (+05:30).

describe("offerPhase", () => {
  it("is the launch offer up to the last second of 31 Jan 2027", () => {
    expect(offerPhase(new Date("2026-12-21T10:00:00+05:30"))).toBe("launch");
    expect(offerPhase(new Date("2027-01-31T23:59:59+05:30"))).toBe("launch");
  });

  it("is the introductory price from 1 Feb to 31 Dec 2027", () => {
    expect(offerPhase(new Date("2027-02-01T00:00:00+05:30"))).toBe("intro");
    expect(offerPhase(new Date("2027-12-31T23:59:59+05:30"))).toBe("intro");
  });

  it("is the normal price from 1 Jan 2028", () => {
    expect(offerPhase(new Date("2028-01-01T00:00:00+05:30"))).toBe("list");
  });

  it("takes milliseconds too", () => {
    expect(offerPhase(OFFER.freeUntil.getTime() - 1)).toBe("launch");
    expect(offerPhase(OFFER.freeUntil.getTime())).toBe("intro");
  });
});

describe("priceInPhase", () => {
  it("launch: paid plans are free, normal price struck through", () => {
    expect(priceInPhase(PLANS.pro, "launch")).toEqual({ price: 0, was: 299 });
    expect(priceInPhase(PLANS.business, "launch")).toEqual({ price: 0, was: 999 });
  });

  it("intro: ₹199 and ₹699 with ₹299 and ₹999 struck through", () => {
    expect(priceInPhase(PLANS.pro, "intro")).toEqual({ price: 199, was: 299 });
    expect(priceInPhase(PLANS.business, "intro")).toEqual({ price: 699, was: 999 });
    expect(percentOff(199, 299)).toBe(33);
    expect(percentOff(699, 999)).toBe(30);
  });

  it("annual: 2 months free in intro and list phases", () => {
    expect(annualPriceInPhase(PLANS.pro, "intro")).toEqual({ price: 1990, was: 2990 });
    expect(annualPriceInPhase(PLANS.business, "intro")).toEqual({ price: 6990, was: 9990 });
    expect(annualPriceInPhase(PLANS.pro, "list")).toEqual({ price: 2990, was: null });
    expect(annualPriceInPhase(PLANS.free, "intro")).toEqual({ price: 0, was: null });
  });

  it("list: the normal price, nothing struck through", () => {
    expect(priceInPhase(PLANS.pro, "list")).toEqual({ price: 299, was: null });
  });

  it("Free is always ₹0, and an unknown phase shows the normal price", () => {
    for (const phase of ["launch", "intro", "list", null]) {
      expect(priceInPhase(PLANS.free, phase)).toEqual({ price: 0, was: null });
    }
    expect(priceInPhase(PLANS.pro, null)).toEqual({ price: 299, was: null });
  });

  it("intro prices stay below the normal prices", () => {
    for (const plan of [PLANS.pro, PLANS.business]) {
      expect(plan.introPriceInr).toBeLessThan(plan.priceInr);
    }
  });
});

describe("plan packaging", () => {
  it("keeps Pro customDomains lower than Business for a clear upgrade ladder", () => {
    expect(PLANS.free.customDomains).toBe(0);
    expect(PLANS.pro.customDomains).toBe(3);
    expect(PLANS.business.customDomains).toBeGreaterThan(PLANS.pro.customDomains);
  });
});

describe("canJoinPaidPlan", () => {
  it("is open in the launch offer and closed after it until checkout is live", () => {
    expect(OFFER.checkoutLive).toBe(false);
    expect(canJoinPaidPlan("launch")).toBe(true);
    expect(canJoinPaidPlan("intro")).toBe(false);
    expect(canJoinPaidPlan("list")).toBe(false);
  });
});

describe("offerSummary", () => {
  it("names the dates and prices", () => {
    const text = offerSummary();
    expect(text).toContain("31 Jan 2027");
    expect(text).toContain("31 Dec 2027");
    expect(text).toContain("₹199");
    expect(text).toContain("₹699");
    expect(text).toContain("₹299");
    expect(text).toContain("₹999");
    expect(text).toContain("₹1990/yr");
  });
});
