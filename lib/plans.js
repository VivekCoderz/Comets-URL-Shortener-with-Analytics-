// Plans (PRD FR-15, rule 7.9). One place for every limit that depends on the plan,
// so the pricing page, the limits and the API all read the same numbers.
//
// Free numbers are the PRD's (50 links a day, 5 API keys, 60 API requests a
// minute). Pro and Business numbers and prices are a team decision (Dec 2026):
// priced in rupees well below Bitly, Rebrandly and Short.io, while every limit
// is at least 1.5–2x what those services give at a similar price (their facts
// are in lib/compare.js). The link limits and the monthly tracked-click caps
// keep one heavy user from costing more than the plan earns (team decision,
// 21 Dec 2026).
// Payments: none yet (PRD Q11 allows "only a plan flag for the demo"). During
// the launch offer switching plans needs no card; after it, paid plans wait
// for checkout (OFFER below).
// No server-only code here, so pages can import it too.
//
// Order matters: plans are listed cheapest first, and the plan picker uses
// priceInr to tell an upgrade from a downgrade.

export const PLANS = {
  free: {
    id: "free",
    name: "Free",
    priceInr: 0,
    dailyLinks: 50,
    apiKeys: 5,
    apiPerMinute: 60,
    customDomains: 0,
    // CSV export of a link's analytics (app/api/links/[id]/analytics/export).
    csvExport: false,
    // Clicks saved for analytics per calendar month (India time), across all
    // of the owner's links. After that the links still open, but their clicks
    // are not saved until the next month (lib/clicks.js applyClickCaps).
    monthlyTrackedClicks: 10_000,
    features: [
      "50 short links a day",
      "10,000 tracked clicks a month, unlimited destination edits",
      "Custom aliases and QR codes with your logo",
      "Click analytics: country, device, browser, referrer",
      "Expiry dates, click limits and passwords",
      "5 API keys, 60 API requests a minute",
    ],
  },
  pro: {
    id: "pro",
    name: "Pro",
    priceInr: 299,
    // Introductory price from 1 Jan to 31 Dec 2027 (see OFFER below).
    introPriceInr: 199,
    dailyLinks: 100,
    apiKeys: 25,
    apiPerMinute: 600,
    // Your own short domain, e.g. go.yourbrand.com (lib/domains.js).
    customDomains: 10,
    csvExport: true,
    monthlyTrackedClicks: 200_000,
    features: [
      "Everything in Free",
      "100 short links a day",
      "2 lakh tracked clicks a month",
      "10 custom domains, e.g. go.yourbrand.com",
      "25 API keys, 600 API requests a minute",
      "CSV export of every link's analytics",
      "Priority support",
    ],
  },
  business: {
    id: "business",
    name: "Business",
    priceInr: 999,
    introPriceInr: 699, // same dates as Pro, see OFFER below
    dailyLinks: 500,
    apiKeys: 100,
    apiPerMinute: 2000,
    customDomains: 25,
    csvExport: true,
    monthlyTrackedClicks: 1_000_000,
    features: [
      "Everything in Pro",
      "500 short links a day",
      "10 lakh tracked clicks a month",
      "25 custom domains",
      "100 API keys, 2,000 API requests a minute",
    ],
  },
};

// ---- Launch offer and introductory price (team decision, 21 Dec 2026) ------
//
// 1. Launch offer, until 31 Dec 2026 at midnight India time: Pro and Business
//    are free. Only accounts that signed in with Google (Google checked the
//    email) can take it, so spam sign-ups can't (app/api/billing/plan/route.js,
//    GOOGLE_REQUIRED).
// 2. From 1 Jan to 31 Dec 2027: the introductory price (introPriceInr), shown
//    next to the normal price struck through.
// 3. From 1 Jan 2028: the normal price (priceInr).
//
// Accounts that took Pro or Business during the offer keep their plan.
// There is no payment provider yet (PRD Q11), so while checkoutLive is false
// nobody can move onto a paid plan after the offer: the button says "Coming
// soon". When Razorpay checkout is live, set checkoutLive to true and send
// upgrades through the checkout.
//
// The dates are India time (+05:30), like the daily limits.
export const OFFER = {
  freeUntil: new Date("2027-01-01T00:00:00+05:30"),
  introUntil: new Date("2028-01-01T00:00:00+05:30"),
  checkoutLive: false,
};

// Which part of the plan above `now` (a Date or milliseconds) falls in:
// "launch" (paid plans free), "intro" (introductory price) or "list".
// Always pass `now`: a page built once must not read the clock itself.
export function offerPhase(now) {
  const time = new Date(now).getTime();
  if (time < OFFER.freeUntil.getTime()) return "launch";
  if (time < OFFER.introUntil.getTime()) return "intro";
  return "list";
}

// The monthly price of `plan` in this phase, and the normal price to strike
// through next to it (null when there is nothing to strike through).
export function priceInPhase(plan, phase) {
  if (plan.priceInr === 0) return { price: 0, was: null };
  if (phase === "launch") return { price: 0, was: plan.priceInr };
  if (phase === "intro" && plan.introPriceInr) return { price: plan.introPriceInr, was: plan.priceInr };
  return { price: plan.priceInr, was: null };
}

// "33" for ₹199 instead of ₹299.
export function percentOff(price, was) {
  return was ? Math.round((1 - price / was) * 100) : 0;
}

// Can someone who is not on a paid plan move onto one in this phase?
// Free during the launch offer; after it only once checkout is live.
export function canJoinPaidPlan(phase) {
  return phase === "launch" || OFFER.checkoutLive;
}

// One sentence about the offer for pages that are built once, not on every
// visit. It names the dates, so it stays true before and after 1 Jan 2027.
// (Update it after 31 Dec 2027.)
export function offerSummary() {
  const { pro, business } = PLANS;
  return `Launch offer: ${pro.name} and ${business.name} are free until 31 Dec 2026 for accounts that sign in with Google. From 1 Jan to 31 Dec 2027 they cost ₹${pro.introPriceInr} and ₹${business.introPriceInr} a month (normally ₹${pro.priceInr} and ₹${business.priceInr}).`;
}

export function planFor(user) {
  return PLANS[user?.plan] ?? PLANS.free;
}
