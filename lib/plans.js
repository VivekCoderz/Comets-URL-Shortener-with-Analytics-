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
// Payments: test mode only (PRD Q11 allows "only a plan flag for the demo"):
// switching plans needs no card and no payment provider.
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
    // Launch offer: paid plans are free for now (no payment provider yet).
    // The pricing page shows the price struck through and "Free" instead.
    // Only accounts that signed in with Google (Google checked the email) can
    // take it, so spam sign-ups can't (app/api/billing/plan/route.js,
    // GOOGLE_REQUIRED). When Razorpay checkout is live, remove this and send
    // upgrades through the checkout.
    launchOffer: true,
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
    launchOffer: true, // same rule as Pro, see above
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

// The paid plans that are free during the launch offer, e.g. "Pro and Business".
export function launchOfferNames() {
  const names = Object.values(PLANS)
    .filter((plan) => plan.launchOffer)
    .map((plan) => plan.name);
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : (names[0] ?? "");
}

export function planFor(user) {
  return PLANS[user?.plan] ?? PLANS.free;
}
