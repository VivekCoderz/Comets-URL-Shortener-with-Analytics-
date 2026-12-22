// No imports, so client components (the home page FAQ) can use it too.

// Questions on the home page (shown as normal text; no FAQ structured data,
// because Google no longer shows FAQ rich results for normal sites).
export const HOME_FAQ = [
  [
    "Is CometURL free?",
    "Yes. Shortening links, making QR codes and basic analytics are free. Pro and Business raise the daily link limit and add your own domain, CSV export and a higher API limit.",
  ],
  [
    "Do I need an account?",
    "No. Anyone can shorten a link and make a QR code. Sign up (free) to save links, see analytics and edit them later.",
  ],
  [
    "Is /Fest the same as /fest?",
    "Yes. Short codes are case-insensitive, so people can't land on the wrong link by typing a capital letter.",
  ],
  [
    "What counts as a click?",
    "A real visit. Bots and link previews (WhatsApp, Slack, crawlers) are not counted, and a quick refresh by the same person counts only as a refresh.",
  ],
  [
    "Do you track people?",
    "We never store IP addresses. Unique visitors are counted with a salted, one-day hash, and raw click data is deleted after 180 days.",
  ],
  [
    "Are short links safe to click?",
    "The website behind every link is checked with Cloudflare's malware and phishing filter, and every link gets a risk score. Links found to be harmful are blocked, and anyone can report a bad link.",
  ],
  [
    "What happens when a link expires?",
    "Visitors see a friendly “link expired” page, or a fallback page you choose. You set the expiry date or click limit when you create the link (or later with Edit in My links, or through the API), and you can pause a link from My links.",
  ],
  [
    "Can my app create links?",
    "Yes. Create an API key in the dashboard and call the REST API. Free keys get 60 requests a minute, Pro keys 600 and Business keys 2,000.",
  ],
];
