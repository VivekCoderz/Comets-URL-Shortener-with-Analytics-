import { BULK_MAX_ITEMS } from "@/lib/bulk";
import { PLANS } from "@/lib/plans";
import { GUEST_DAILY_LIMIT } from "@/lib/rateLimit";

// Comparison pages (/compare and /compare/<slug>). ONE place for every fact
// about other URL shorteners, so a teammate can update them here only.
//
// Rules for this file:
// - Every competitor fact comes from that company's own website, checked on
//   the date in checkedOn. Each fact has the exact page it came from
//   (sourceUrl), and the page links to it.
// - Nothing from memory. If we could not check something, it goes in
//   "unverified" (a short note of WHAT we could not check). The page then
//   shows "Not verified: check their site" with a link to their site.
// - The CometURL column is built from our own code (lib/plans.js,
//   lib/rateLimit.js, lib/bulk.js), so it can't drift from the real limits.
// - No scores or ratings. Ease of use is a matter of taste, so it is not here.

export const CHECKED_ON = "2026-12-08";

// Shown in a cell when we could not check something.
export const UNVERIFIED_LABEL = "Not verified: check their site";

// The rows of every comparison table, in order.
export const COMPARE_ROWS = [
  { id: "freePlan", label: "Free plan" },
  { id: "paidPricing", label: `Paid pricing (as of ${CHECKED_ON})` },
  { id: "analytics", label: "Click analytics" },
  { id: "customDomains", label: "Custom domains" },
  { id: "qrCodes", label: "QR codes" },
  { id: "api", label: "API" },
  { id: "bulk", label: "Bulk shortening" },
  { id: "linkManagement", label: "Link management" },
  { id: "team", label: "Team features" },
  { id: "expiryPassword", label: "Link expiry and passwords" },
];

// ---- CometURL (from our own code) -------------------------------------------

const { free, pro, business } = PLANS;

// Plain text per row. Limitations are stated plainly on purpose.
export const COMETURL_ROWS = {
  freePlan: [
    `No account: ${GUEST_DAILY_LIMIT} links a day. Free account (₹0): ${free.dailyLinks} links a day, saved in your dashboard.`,
    "Custom short names, a QR code for every link, click analytics, editing and the API are on the free plan.",
  ],
  paidPricing: [
    `${pro.name}: ₹${pro.priceInr}/month list price, ${pro.dailyLinks} links a day, ${pro.customDomains} custom domains.`,
    `${business.name}: ₹${business.priceInr}/month list price, ${business.dailyLinks.toLocaleString("en-IN")} links a day, ${business.customDomains} custom domains.`,
    pro.launchOffer
      ? "Both are free for now during our launch offer, only for accounts signed in with Google. The offer will end when paid checkout goes live."
      : "Paid through the Plan & billing page.",
  ],
  analytics: [
    "Clicks, unique visitors, country, device, browser and referrer in the dashboard. Operating system is in the API and the CSV export.",
    "QR code scans are counted separately from clicks. City is not shown.",
    `CSV export of a link's analytics is on ${pro.name} and ${business.name}. Raw click data is deleted after 180 days.`,
    `Tracked clicks a month: ${free.monthlyTrackedClicks.toLocaleString("en-IN")} on ${free.name}, ${pro.monthlyTrackedClicks.toLocaleString("en-IN")} on ${pro.name}, ${business.monthlyTrackedClicks.toLocaleString("en-IN")} on ${business.name}. After that, links still open but clicks are not counted until the next month.`,
  ],
  customDomains: [
    `Your own short domain, e.g. go.yourbrand.com: ${pro.customDomains} on ${pro.name}, ${business.customDomains} on ${business.name}. Not on ${free.name}, where links use the CometURL domain.`,
  ],
  qrCodes: ["A QR code for every link, with your colours and logo, PNG download, no watermark."],
  api: [
    `REST API with API keys. ${free.name}: ${free.apiKeys} keys, ${free.apiPerMinute} requests a minute. ${pro.name}: ${pro.apiKeys} keys, ${pro.apiPerMinute} a minute. ${business.name}: ${business.apiKeys} keys, ${business.apiPerMinute.toLocaleString("en-IN")} a minute.`,
  ],
  bulk: [
    `Logged-in users: up to ${BULK_MAX_ITEMS} links per batch from a pasted list or a CSV file, up to 5 batches a minute. Each link counts towards your daily limit.`,
  ],
  linkManagement: [
    "Edit the destination and title on the free plan; the short link and QR code stay the same.",
    "Search, tags (up to 10 per link), status filters, pause and resume, and CSV export of all your links.",
  ],
  team: ["Not available. Each account belongs to one person; there are no team workspaces."],
  expiryPassword: [
    "Password protection, an expiry date and a click limit, set from the dashboard or the REST API, on every plan including Free.",
  ],
};

// Things CometURL does NOT do, shown on every comparison page.
export const COMETURL_LIMITS = [
  `No custom domains on ${free.name}: you need ${pro.name} or ${business.name} for your own domain.`,
  "No team accounts or shared workspaces.",
  "Every redirect is a 302 (temporary) redirect; there is no 301 option.",
  `${pro.name} (₹${pro.priceInr}/month) and ${business.name} (₹${business.priceInr}/month) are free only during the launch offer, and only for accounts signed in with Google.`,
  `Daily limits: ${GUEST_DAILY_LIMIT} links without an account, ${free.dailyLinks} on ${free.name}, ${pro.dailyLinks} on ${pro.name}, ${business.dailyLinks.toLocaleString("en-IN")} on ${business.name}.`,
];

// ---- Competitors (from their official sites) --------------------------------
// rows.<id> = { facts: [{ text, sourceUrl }], unverified?: "what we could not check" }
// A row with no facts must have "unverified".

const BITLY_PRICING = "https://bitly.com/pages/pricing";
const BITLY_FREE_BLOG = "https://bitly.com/blog/bitly-free-plan/";

const TINYURL_FREE = "https://tinyurl.com/blog/whats-included-in-tinyurls-free-plan/";

const REBRANDLY_PRICING = "https://www.rebrandly.com/pricing";

const SHORTIO_PRICING = "https://short.io/pricing";

export const COMPETITORS = [
  {
    slug: "bitly",
    name: "Bitly",
    officialSite: "https://bitly.com",
    checkedOn: CHECKED_ON,
    // Link to our older, shorter page about the same competitor.
    alternativePath: "/bitly-alternative",
    rows: {
      freePlan: {
        facts: [
          {
            text: "$0/month: 5 links/month, 2 QR Codes/month, 3 custom back-halves/month, 2 custom landing pages. Unlimited clicks and scans. Shown \"With Ads\".",
            sourceUrl: BITLY_PRICING,
          },
        ],
      },
      paidPricing: {
        facts: [
          {
            text: "Core $10/month (annual only, $120/year). Growth $29/month ($348 annual charge). Premium $199/month ($2,388 annual charge). Enterprise: custom pricing. Prices shown with the $ symbol.",
            sourceUrl: BITLY_PRICING,
          },
          {
            text: "Links per month: Core 100, Growth 500, Premium 3,000. QR Codes per month: Core 5, Growth 10, Premium 200. Enterprise: custom.",
            sourceUrl: BITLY_PRICING,
          },
        ],
        unverified: "Monthly-billed prices for Growth and Premium (only annual charges were readable).",
      },
      analytics: {
        facts: [
          {
            text: "Click and scan analytics are listed as not included on Free.",
            sourceUrl: BITLY_FREE_BLOG,
          },
          {
            text: "Click and scan data history: Core 30 days, Growth 4 months, Premium 1 year (adds city-level and device type data), Enterprise 2 years.",
            sourceUrl: BITLY_PRICING,
          },
        ],
      },
      customDomains: {
        facts: [
          {
            text: "Core lists a \"Complimentary custom domain\" (with a footnote). Branded links are listed from Growth; multiple custom domains on a higher tier.",
            sourceUrl: BITLY_PRICING,
          },
        ],
        unverified: "Which plan a custom domain starts on: Bitly's free-plan blog post says branded domains start with Growth, which differs from the pricing page.",
      },
      qrCodes: {
        facts: [
          {
            text: "Free: 2 QR Codes/month with QR Code customizations. Core and up: advanced customizations and QR Code redirects.",
            sourceUrl: BITLY_PRICING,
          },
        ],
      },
      api: {
        facts: [
          {
            text: "Available on Free with 1,000 API requests/month. Core 5,000, Growth 25,000, Premium 50,000, Enterprise custom.",
            sourceUrl: BITLY_PRICING,
          },
        ],
      },
      bulk: {
        facts: [
          {
            text: "Growth and above. Growth: 100 links per upload (10 QR Codes). Premium: 3,000 links per upload (200 QR Codes). Not on Free or Core.",
            sourceUrl: BITLY_PRICING,
          },
        ],
      },
      linkManagement: {
        facts: [
          {
            text: "A free-plan link's destination cannot be changed after creation.",
            sourceUrl: BITLY_FREE_BLOG,
          },
          {
            text: "Link redirects (changing the destination) per month: Core 5, Growth 20, Premium 110, Enterprise custom.",
            sourceUrl: BITLY_PRICING,
          },
        ],
        unverified: "Tags and search per plan.",
      },
      team: {
        facts: [
          {
            text: "Group permissions, user management and an activity log are listed in the plan table. Enterprise lists multiple users and group permission management.",
            sourceUrl: BITLY_PRICING,
          },
        ],
        unverified: "Exact number of users on plans below Enterprise.",
      },
      expiryPassword: {
        facts: [
          {
            text: "Links created on the free plan do not expire.",
            sourceUrl: BITLY_FREE_BLOG,
          },
        ],
        unverified: "Which paid plans can set a link expiration, and whether password protection is offered.",
      },
    },
    // Fair, fact-based reasons (each one matches a row above).
    cometFit: [
      `You want more than 5 new links a month for free: CometURL's free account allows ${free.dailyLinks} a day.`,
      "You want click analytics on a free plan: Bitly lists click and scan analytics as not included on Free.",
      "You want to change where a free link goes: Bitly says free-plan destinations can't be changed after creation.",
    ],
    suitsBetter: [
      "You work as a team: Bitly lists group permissions and user management; CometURL accounts are single-person.",
      "You need city-level data or long history: Bitly Premium lists city-level data and 1 year of history (Enterprise 2 years).",
      "You upload thousands of links at once: Bitly Premium lists 3,000 links per upload; CometURL takes 100 per batch.",
    ],
    faq: [
      [
        "Can I change where a free Bitly link goes?",
        "Bitly's own blog says a free-plan link's destination can't be changed after it is created. On CometURL, any logged-in user (free plan included) can edit a link's destination.",
      ],
      [
        "Does Bitly's free plan have click analytics?",
        "Bitly's blog lists click and scan analytics as not included on the free plan. CometURL's free account shows clicks, unique visitors, country, device, browser and referrer.",
      ],
    ],
  },
  {
    slug: "tinyurl",
    name: "TinyURL",
    officialSite: "https://tinyurl.com",
    checkedOn: CHECKED_ON,
    alternativePath: "/tinyurl-alternative",
    rows: {
      freePlan: {
        facts: [
          {
            text: "Uses the default tinyurl.com domain. Includes custom aliases, link history in the account, and a QR code for each link.",
            sourceUrl: TINYURL_FREE,
          },
        ],
        unverified: "Monthly limits on links and QR codes on the free plan.",
      },
      paidPricing: {
        facts: [
          {
            text: "An official blog post from 7 Feb 2025 says Pro starts at $9.99/mo and Bulk 100k at $99.00/mo (billing period not stated).",
            sourceUrl: "https://tinyurl.com/blog/link-management-tools/",
          },
          {
            text: "An older official blog post from 23 Sep 2024 says $12.99/month billed monthly, or $9.99/month billed annually, for 500 active URLs; Bulk from $99/month for 100K active links.",
            sourceUrl: "https://tinyurl.com/blog/finding-the-best-url-shortener-for-podcasts/",
          },
        ],
        unverified: "Current prices: their pricing page could not be read, and the two blog posts disagree.",
      },
      analytics: {
        facts: [
          {
            text: "Detailed analytics are listed under Pro plans.",
            sourceUrl: TINYURL_FREE,
          },
          {
            text: "Data shown: clicks over time, region (country and sub-region), peak days and times, browser, device and platform, language, total/human/bot/unique clicks, unique visitors and referrers.",
            sourceUrl: "https://tinyurl.com/blog/what-info-captured-dashboard/",
          },
          {
            text: "Analytics are tracked from the time a free account is created; links made as a guest (no account) are not tracked.",
            sourceUrl: "https://tinyurl.com/blog/see-analytics-after-upgrade-paid-plan/",
          },
        ],
        unverified: "How long analytics are kept, and what free accounts can see.",
      },
      customDomains: {
        facts: [
          {
            text: "Available on paid plans (Pro and Bulk): a new domain, an existing domain, or a subdomain.",
            sourceUrl: "https://tinyurl.com/blog/what-is-branded-domain",
          },
        ],
      },
      qrCodes: {
        facts: [
          {
            text: "A QR code is made for every link, including on the free plan. Changing where it points needs a paid plan.",
            sourceUrl: "https://tinyurl.com/blog/are-tinyurl-qr-codes-dynamic/",
          },
        ],
        unverified: "QR code design options and which plan includes them.",
      },
      api: {
        facts: [
          {
            text: "Free plan users can use the API. No limits are stated on that page.",
            sourceUrl: "https://tinyurl.com/blog/can-use-api-shorten-links-tinyurl-free/",
          },
        ],
        unverified: "API rate limits and paid-only API features.",
      },
      bulk: {
        facts: [
          {
            text: "Bulk plans are for high-volume link creation, mainly transactional messages (one link per recipient), and include custom domains.",
            sourceUrl: "https://tinyurl.com/blog/what-included-tinyurl-free/",
          },
        ],
        unverified: "Bulk shortening or CSV import, and which plan includes it.",
      },
      linkManagement: {
        facts: [
          {
            text: "Free-plan links can't be edited once made; editing the destination needs a paid plan.",
            sourceUrl: "https://tinyurl.com/blog/change-destination-short-links-tinyurl-free/",
          },
          {
            text: "Paid users can edit the alias and the destination URL, and assign tags.",
            sourceUrl: "https://tinyurl.com/blog/how-to-edit-your-tinyurl-links/",
          },
        ],
        unverified: "Link search in the dashboard.",
      },
      team: {
        facts: [],
        unverified: "Team features and which plan includes them.",
      },
      expiryPassword: {
        facts: [
          {
            text: "Links do not expire, as long as they follow TinyURL's Terms of Use.",
            sourceUrl: "https://tinyurl.com/blog/do-tinyurls-expire/",
          },
        ],
        unverified: "Setting your own expiry date, and password protection.",
      },
    },
    cometFit: [
      "You want to edit a link's destination without paying: TinyURL says editing needs a paid plan; CometURL allows it on the free plan.",
      "You want click analytics without a paid plan: TinyURL lists detailed analytics under Pro plans.",
      "You want a password on a link: CometURL has it on the free plan.",
    ],
    suitsBetter: [
      `You send very high volumes (one link per message): TinyURL has Bulk plans for that; CometURL ${business.name} allows ${business.dailyLinks.toLocaleString("en-IN")} links a day.`,
      "You want more analytics detail: TinyURL lists sub-region, language and human vs bot clicks.",
    ],
    faq: [
      [
        "Can I edit a free TinyURL link?",
        "TinyURL's help articles say free-plan links can't be edited once they are made; you need a paid plan. On CometURL, free accounts can edit a link's destination.",
      ],
      [
        "Why are TinyURL's prices shown from blog posts?",
        "Their pricing page loads with JavaScript and we could not read it. We show the prices from their own blog posts, with dates, and mark current prices as not verified. Check their site before you decide.",
      ],
    ],
  },
  {
    slug: "rebrandly",
    name: "Rebrandly",
    officialSite: "https://www.rebrandly.com",
    checkedOn: CHECKED_ON,
    alternativePath: "/rebrandly-alternative",
    rows: {
      freePlan: {
        facts: [
          {
            text: "$0: 10 links/month, 10 QR codes/month (with a watermark), 1 custom domain (Yourbrand.bio) plus 1 free rebrand.ly domain, 1 link gallery, 1 workspace.",
            sourceUrl: REBRANDLY_PRICING,
          },
        ],
      },
      paidPricing: {
        facts: [
          {
            text: "Essentials $8/month billed annually or $11 monthly (250 links/month). Professional $22/month annually or $32 monthly (1,500 links/month, 14-day free trial). Growth $104/month annually or $149 monthly (3,500 links/month). Enterprise: custom pricing.",
            sourceUrl: REBRANDLY_PRICING,
          },
        ],
        unverified: "The page also contained other, unlabelled prices, and no currency code (only $).",
      },
      analytics: {
        facts: [
          {
            text: "Free: detailed data on 100 clicks/scans a month and 30 days of history; country, city/region, language, browser/OS on Free. Device type and human vs bot from Essentials; referral source from Professional.",
            sourceUrl: REBRANDLY_PRICING,
          },
          {
            text: "History: Essentials 3 months, Professional 6 months, Growth 1 year, Enterprise 2 years.",
            sourceUrl: REBRANDLY_PRICING,
          },
        ],
      },
      customDomains: {
        facts: [
          {
            text: "Free 1 (Yourbrand.bio) plus rebrand.ly; Essentials 2; Professional 3; Growth 10; Enterprise custom.",
            sourceUrl: REBRANDLY_PRICING,
          },
        ],
      },
      qrCodes: {
        facts: [
          {
            text: "Free: 10/month with a watermark, custom colours included. Custom logo or image from Essentials. Unlimited scans.",
            sourceUrl: REBRANDLY_PRICING,
          },
        ],
      },
      api: {
        facts: [
          {
            text: "On all plans including Free. Rate limits: Free 100 calls/min, Essentials 300, Professional 600, Growth 1k, Enterprise up to 100k calls/sec.",
            sourceUrl: REBRANDLY_PRICING,
          },
        ],
      },
      bulk: {
        facts: [
          {
            text: "\"Bulk link edit & import\" on Professional, Growth and Enterprise.",
            sourceUrl: REBRANDLY_PRICING,
          },
          {
            text: "CSV import needs a custom domain, one domain per import.",
            sourceUrl: "https://support.rebrandly.com/en/articles/469621",
          },
        ],
      },
      linkManagement: {
        facts: [
          {
            text: "Destination edits per month: Free none, Essentials 10, Professional 50, Growth 150, Enterprise custom.",
            sourceUrl: REBRANDLY_PRICING,
          },
          {
            text: "Link tags: Free 5, Essentials 20, Professional 50, Growth 1,000, Enterprise 10,000. Searchable link notes from Professional.",
            sourceUrl: REBRANDLY_PRICING,
          },
        ],
        unverified: "General link search and filters per plan.",
      },
      team: {
        facts: [
          {
            text: "Teammates from Professional (2+), Growth (5+), Enterprise custom. Free and Essentials: 1 workspace, no teammates.",
            sourceUrl: REBRANDLY_PRICING,
          },
        ],
      },
      expiryPassword: {
        facts: [
          {
            text: "Link expiration on Professional, Growth and Enterprise. Password-protected links per month: Professional 50, Growth 150, Enterprise custom; not on Free or Essentials.",
            sourceUrl: REBRANDLY_PRICING,
          },
        ],
      },
    },
    cometFit: [
      `You make more than 10 links a month for free: CometURL's free account allows ${free.dailyLinks} a day.`,
      "You want to edit destinations and add passwords for free: Rebrandly lists no destination edits and no password links on Free.",
      "You want QR codes with your logo and no watermark for free: Rebrandly's free QR codes have a watermark and logos start at Essentials.",
    ],
    suitsBetter: [
      `You want a custom domain without paying: Rebrandly includes one even on Free (Yourbrand.bio); CometURL's custom domains start at ${pro.name}.`,
      "You work as a team: Rebrandly lists teammates from Professional.",
      "You need city or region data: Rebrandly lists city/region on Free; CometURL does not show city.",
      "You need longer analytics history: up to 2 years on Rebrandly Enterprise.",
    ],
    faq: [
      [
        "Does Rebrandly's free plan include a custom domain?",
        `Yes, their pricing page lists 1 custom domain (Yourbrand.bio) plus a free rebrand.ly domain on Free. CometURL offers custom domains on ${pro.name} (${pro.customDomains}) and ${business.name} (${business.customDomains}), not on ${free.name}.`,
      ],
      [
        "Can I edit link destinations on Rebrandly's free plan?",
        "Their pricing page lists no destination edits on Free (10 a month from Essentials). CometURL's free plan lets you edit destinations.",
      ],
    ],
  },
  {
    slug: "short-io",
    name: "Short.io",
    officialSite: "https://short.io",
    checkedOn: CHECKED_ON,
    alternativePath: null,
    rows: {
      freePlan: {
        facts: [
          {
            text: "1 user, 5 custom domains, 1,000 branded links in total (over the account's lifetime, not per month), 1,000 link automation (API/bulk), 50,000 tracked clicks a month, 3 folders, 10 MB storage.",
            sourceUrl: SHORTIO_PRICING,
          },
          {
            text: "Commercial use is allowed on the free plan.",
            sourceUrl: SHORTIO_PRICING,
          },
        ],
      },
      paidPricing: {
        facts: [
          {
            text: "Monthly: Hobby $5, Pro $18, Team $48, Enterprise $148. Annual: Hobby $50/yr, Pro $180/yr, Team $480/yr, Enterprise $1,480/yr (USD).",
            sourceUrl: SHORTIO_PRICING,
          },
          {
            text: "7-day free trial on every paid plan. Hobby: 7 domains, 2,500 branded links, 100,000 tracked clicks/mo. Pro: 10 domains, unlimited links and tracked clicks. Team: 50 domains. Enterprise: unlimited domains.",
            sourceUrl: SHORTIO_PRICING,
          },
        ],
      },
      analytics: {
        facts: [
          {
            text: "Clicks over time, operating systems, browsers, countries and cities, referrers, social referrers, top links, UTM medium/source/campaign, with date and timezone filters.",
            sourceUrl: "https://docs.short.io/articles/statistics/short.io-metrics/what-do-statistics-metrics-mean",
          },
          {
            text: "Free: detailed stats for the first 50,000 clicks; after that data is still collected but hidden.",
            sourceUrl: SHORTIO_PRICING,
          },
          {
            text: "Aggregated stats kept 26 months, per-click data 1 year.",
            sourceUrl: "https://docs.short.io/articles/statistics/click-statistics-storage-policy-at-short.io",
          },
        ],
      },
      customDomains: {
        facts: [
          {
            text: "On every plan, including Free (5 domains on Free). Domain registration fees are not included.",
            sourceUrl: SHORTIO_PRICING,
          },
        ],
      },
      qrCodes: {
        facts: [
          {
            text: "Classic QR codes on every plan, with colours and logo, PNG/SVG/PDF download. AI QR codes from Pro.",
            sourceUrl: "https://docs.short.io/articles/features/features/how-to-create-qr-codes-for-short-links",
          },
        ],
        unverified: "Any monthly limit on QR codes.",
      },
      api: {
        facts: [
          {
            text: "API on every plan, 50 requests/second. Links made through the API or bulk count towards \"link automation\" (1,000 on Free).",
            sourceUrl: SHORTIO_PRICING,
          },
        ],
      },
      bulk: {
        facts: [
          {
            text: "Bulk create through the API (up to 1,000 links per call), CSV import and Google Sheets. Counts towards the link automation limit.",
            sourceUrl: "https://docs.short.io/articles/features/bulk-features/how-to-shorten-or-create-links-in-bulk",
          },
        ],
      },
      linkManagement: {
        facts: [
          {
            text: "Destination editing, slug editing and tags on every plan; search and filters by original URL, title, tags, slug and dates; folders (3 on Free).",
            sourceUrl: SHORTIO_PRICING,
          },
        ],
      },
      team: {
        facts: [
          {
            text: "Free, Hobby and Pro: 1 user. Team and Enterprise: unlimited users. Multiple teams and SSO on Enterprise. Roles: Admin, User, Read-only.",
            sourceUrl: SHORTIO_PRICING,
          },
        ],
      },
      expiryPassword: {
        facts: [
          {
            text: "Password protection, link expiration and click-limit expiration from the Pro plan.",
            sourceUrl: SHORTIO_PRICING,
          },
        ],
      },
    },
    cometFit: [
      "You want a password on a link without paying: Short.io lists password protection from its Pro plan.",
      "You don't need your own domain and want to start with no setup: CometURL works without connecting a domain, even without an account.",
      `You want a daily allowance instead of a lifetime total: CometURL's free account allows ${free.dailyLinks} links a day; Short.io's free plan has 1,000 branded links in total.`,
    ],
    suitsBetter: [
      `You want your own domains on a free plan: Short.io includes 5 custom domains on Free; CometURL's custom domains start at ${pro.name}.`,
      "You work as a team: Short.io lists unlimited users on Team and Enterprise.",
      "You need city data or UTM reports: Short.io lists cities and UTM sources in its statistics.",
      "You create links in large batches: Short.io's API takes up to 1,000 links per call; CometURL takes 100 per batch.",
    ],
    faq: [
      [
        "Is Short.io's free plan limit per month?",
        "No. Their pricing page says the free plan's 1,000 branded links are issued once and used over the account's lifetime; tracked clicks are 50,000 a month.",
      ],
      [
        "Does Short.io offer custom domains on the free plan?",
        `Yes, 5 custom domains on Free, according to their pricing page. CometURL offers custom domains on ${pro.name} (${pro.customDomains}) and ${business.name} (${business.customDomains}), not on ${free.name}.`,
      ],
    ],
  },
];

// /compare/bitly
export function comparePath(slug) {
  return `/compare/${slug}`;
}

export function getCompetitor(slug) {
  return COMPETITORS.find((competitor) => competitor.slug === slug) ?? null;
}

// Every page a competitor's facts came from, once each, for the "Sources" list.
export function sourcesFor(competitor) {
  const urls = new Set();
  for (const { id } of COMPARE_ROWS) {
    for (const fact of competitor.rows[id].facts) urls.add(fact.sourceUrl);
  }
  return [...urls];
}
