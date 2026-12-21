// Blog post: how to choose a free URL shortener, with the free plans of
// CometURL, Bitly, TinyURL, Rebrandly and Short.io (format: lib/blog/index.js).
// Competitor facts come only from their official pages, checked on 2026-12-08
// (listed in the "Sources" section). CometURL facts match lib/plans.js and
// lib/rateLimit.js. When a competitor changes its plans, update this post and
// set dateModified.
const post = {
  slug: "best-free-url-shorteners",
  title: "Best Free URL Shorteners: How to Choose (and What Each Free Plan Really Gives You)",
  seoTitle: "Best Free URL Shorteners: How to Choose",
  description:
    "An honest look at the free plans of CometURL, Bitly, TinyURL, Rebrandly and Short.io: link limits, analytics, editing, custom domains and QR codes, checked on official pages on 8 December 2026.",
  datePublished: "2026-12-08",
  dateModified: "2026-12-20", // new Pro/Business plans, custom domains
  author: { name: "CometURL Team" },
  tags: ["comparison", "url-shortener", "free-tools", "analytics"],
  tools: [
    { label: "Try the free URL shortener", href: "/free-url-shortener" },
    { label: "See CometURL's plans", href: "/pricing" },
  ],
  body: [
    {
      type: "p",
      text: "\"Free\" means very different things for URL shorteners. One service gives you a handful of links a month, another gives you a thousand in total, and a third gives you a daily allowance. Some include click analytics on the free plan; others keep them for paying customers. This guide shows what to look for, then walks through five services using only what their own pricing and help pages say.",
    },
    {
      type: "tip",
      text: "All competitor prices and limits below are as of 2026-12-08, taken from each company's official pages (see Sources at the end). Plans change often, so check the pricing page before you decide. We make CometURL, so read our section with that in mind.",
    },
    { type: "h2", id: "how-to-choose", text: "How to choose a free URL shortener" },
    {
      type: "ul",
      items: [
        "Link allowance and its period: per day, per month, or a lifetime total. Five links a month and fifty a day are very different.",
        "Click analytics: are they included free, which details do you get (country, device, referrer), and for how long is the history kept?",
        "Editing: can you change where a link points after you've printed it? On many free plans you can't.",
        "Custom domain: do you need links on your own domain (`go.yourbrand.com`), or is a readable alias on the service's domain enough?",
        "QR codes: how many, any watermark, and can you add your logo?",
        "API and bulk tools: important if you create links from code or a spreadsheet.",
        "Teams: whether more than one person can manage the same links.",
      ],
    },
    { type: "h2", id: "at-a-glance", text: "Free plans at a glance" },
    {
      type: "table",
      head: ["Service", "Free link allowance", "Click analytics on free", "Edit destination on free", "Custom domain on free"],
      rows: [
        ["CometURL", "50 a day with an account, 10 a day as a guest", "Yes, with a free account", "Yes, with an account", "No (paid plans)"],
        ["Bitly", "5 links a month", "Not included", "No", "No (paid plans)"],
        ["TinyURL", "Not stated on the pages we could read", "Detailed analytics listed under Pro", "No", "No (paid plans)"],
        ["Rebrandly", "10 links a month", "Yes, detailed data on 100 clicks a month, 30-day history", "No", "Yes, 1 (Yourbrand.bio) plus rebrand.ly"],
        ["Short.io", "1,000 branded links in total (lifetime)", "Yes, detailed stats for the first 50,000 clicks", "Yes", "Yes, up to 5"],
      ],
    },
    { type: "h2", id: "cometurl", text: "CometURL" },
    {
      type: "p",
      text: "CometURL is a free shortener built for people who share links on WhatsApp, Instagram and posters. Without an account you can shorten 10 links a day. A free account raises that to 50 a day and adds custom aliases, QR codes with your colours and logo (no watermark), editing of the destination, expiry dates, click limits, passwords and a REST API (5 API keys, 60 requests a minute). Analytics show clicks by country, device, browser and referrer, and QR scans are counted apart from clicks; the API and CSV export also include the operating system.",
    },
    {
      type: "p",
      text: "The free plan's analytics count up to 10,000 clicks a month; links keep working after that. Pro raises the limits to 100 links a day and 2 lakh tracked clicks a month, and adds 10 custom domains and CSV export of analytics; Business allows 500 links a day, 10 lakh tracked clicks and 25 custom domains. They're listed at ₹299 and ₹999 a month. In our launch offer they are free until 31 Dec 2026 for accounts that sign in with Google, then ₹199 and ₹699 a month until 31 Dec 2027.",
    },
    {
      type: "p",
      text: "The limitations are real: there are no custom domains on the free plan, so free links use `cometurl.vercel.app`; there are no team accounts; analytics don't show cities; and every redirect is a temporary (302) redirect. If you want your own domain without paying, or shared team workspaces, one of the others will suit you better. Details in the [CometURL vs Bitly comparison](/compare/bitly).",
    },
    { type: "h2", id: "bitly", text: "Bitly" },
    {
      type: "p",
      text: "Bitly's Free plan costs $0 a month and includes 5 links a month, 2 QR Codes a month, 3 custom back-halves a month and 2 custom landing pages, with unlimited clicks and scans. The pricing page shows the Free plan \"With Ads\". Bitly's own blog post about the free plan says click and scan analytics are not included and that a free link's destination can't be changed after creation. The good news: links made on the free plan don't expire, and the API is available with 1,000 requests a month.",
    },
    {
      type: "p",
      text: "Paid plans (as of 2026-12-08) start with Core at $10 a month billed annually ($120 a year), then Growth ($29 a month, $348 a year) and Premium ($199 a month, $2,388 a year). Bitly is a large, established service, so it's a sensible choice when you need a mature product and are ready to pay. See [CometURL vs Bitly](/compare/bitly).",
    },
    { type: "h2", id: "tinyurl", text: "TinyURL" },
    {
      type: "p",
      text: "TinyURL's free plan uses the `tinyurl.com` domain and includes custom aliases, link history in your account and a QR code for every link. Its help pages say links don't expire (as long as they follow the terms of use) and that free users can use the API. Editing a link after it's made, branded domains and detailed analytics are on paid plans.",
    },
    {
      type: "p",
      text: "We couldn't read TinyURL's current prices: its pricing page loads with JavaScript, and older official blog posts quote different figures. Check their pricing page for today's numbers. TinyURL is a good fit if you want quick, permanent links and don't need statistics. See [CometURL vs TinyURL](/compare/tinyurl).",
    },
    { type: "h2", id: "rebrandly", text: "Rebrandly" },
    {
      type: "p",
      text: "Rebrandly focuses on branded links. As of 2026-12-08 its Free plan gives 10 links and 10 QR codes a month (the QR codes carry a watermark), one custom domain (a Yourbrand.bio domain) plus the free rebrand.ly domain, and API access at 100 calls a minute. Analytics on Free cover detailed data for 100 clicks or scans a month, with 30 days of history.",
    },
    {
      type: "p",
      text: "Destination edits start with Essentials ($8 a month billed annually, $11 monthly). Teammates, link expiration and password protection start with Professional ($22 a month billed annually, $32 monthly). Pick Rebrandly if your own domain matters most. See [CometURL vs Rebrandly](/compare/rebrandly).",
    },
    { type: "h2", id: "short-io", text: "Short.io" },
    {
      type: "p",
      text: "Short.io has the most generous free plan for custom domains: up to 5, with 1,000 branded links in total (a lifetime limit, not monthly), 50,000 tracked clicks a month, destination editing, tags and the API. Its FAQ says commercial use is allowed on Free, and that detailed statistics are visible for your first 50,000 clicks. The free plan has one user; unlimited users start with the Team plan.",
    },
    {
      type: "p",
      text: "Paid plans as of 2026-12-08: Hobby $5 a month, Pro $18, Team $48 and Enterprise $148 (monthly billing), each with a 7-day free trial. Password protection and link expiration start with Pro. Choose Short.io if you want your own domain on a free plan. See [CometURL vs Short.io](/compare/short-io).",
    },
    { type: "h2", id: "which-to-pick", text: "Which one should you pick?" },
    {
      type: "ul",
      items: [
        "You share many links a day and want analytics and QR codes for free, and the service's domain is fine: CometURL.",
        "You want your own domain without paying: Short.io, or Rebrandly if you need only a few links a month.",
        "You need a few permanent links and don't care about statistics: TinyURL or Bitly's free plan.",
        "You're a company that needs teams, many domains and support: compare the paid plans of Bitly, Rebrandly and Short.io.",
      ],
    },
    {
      type: "p",
      text: "Whatever you choose, use readable aliases and add UTM tags to links that go to your own site. Our guides on [how to track link clicks](/blog/how-to-track-link-clicks) and [Bitly alternatives](/blog/best-bitly-alternatives) go deeper.",
    },
    { type: "h2", id: "sources", text: "Sources" },
    {
      type: "ul",
      items: [
        "[Bitly pricing](https://bitly.com/pages/pricing) and [Bitly's free plan explained](https://bitly.com/blog/bitly-free-plan/)",
        "[What's included in TinyURL's free plan](https://tinyurl.com/blog/whats-included-in-tinyurls-free-plan/), [Do TinyURLs expire?](https://tinyurl.com/blog/do-tinyurls-expire/) and [Can I use the API on the free plan?](https://tinyurl.com/blog/can-use-api-shorten-links-tinyurl-free/)",
        "[Rebrandly pricing](https://www.rebrandly.com/pricing)",
        "[Short.io pricing](https://short.io/pricing)",
        "CometURL: [our pricing page](/pricing)",
      ],
    },
    {
      type: "p",
      text: "Bitly, TinyURL, Rebrandly and Short.io are trademarks of their owners. CometURL is not connected to or endorsed by any of them. Facts were checked on 8 December 2026 and may have changed since.",
    },
  ],
};

export default post;
