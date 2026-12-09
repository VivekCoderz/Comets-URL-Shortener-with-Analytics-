// Plans (PRD FR-15, rule 7.9). One place for every limit that depends on the plan,
// so the pricing page, the limits and the API all read the same numbers.
//
// Free numbers are the PRD's (50 links a day, 5 API keys, 60 API requests a
// minute). Pro numbers and price are this project's choice for the demo.
// Payments: test mode only (PRD Q11 allows "only a plan flag for the demo"):
// switching plans needs no card and no payment provider.
// No server-only code here, so pages can import it too.

export const PLANS = {
  free: {
    id: "free",
    name: "Free",
    priceInr: 0,
    dailyLinks: 50,
    apiKeys: 5,
    apiPerMinute: 60,
    customDomains: 0,
    features: [
      "50 short links a day",
      "Custom aliases and QR codes with your logo",
      "Click analytics: country, device, browser, referrer",
      "Expiry dates, click limits and passwords",
      "5 API keys, 60 API requests a minute",
    ],
  },
  pro: {
    id: "pro",
    name: "Pro",
    priceInr: 199,
    // Launch offer: Pro is free for now (no payment provider yet). The
    // pricing page shows ₹199 struck through and "Free" instead. Only accounts
    // that signed in with Google (Google checked the email) can take it, so
    // spam sign-ups can't (app/api/billing/plan/route.js, GOOGLE_REQUIRED).
    // When Razorpay checkout is live, remove this and send upgrades through
    // the checkout.
    launchOffer: true,
    dailyLinks: 500,
    apiKeys: 25,
    apiPerMinute: 300,
    // Your own short domain, e.g. go.yourbrand.com (lib/domains.js).
    customDomains: 3,
    features: [
      "Everything in Free",
      "500 short links a day",
      "25 API keys, 300 API requests a minute",
      "3 custom domains, e.g. go.yourbrand.com",
      "CSV export of every link's analytics",
      "Priority support",
    ],
  },
};

export function planFor(user) {
  return PLANS[user?.plan] ?? PLANS.free;
}
