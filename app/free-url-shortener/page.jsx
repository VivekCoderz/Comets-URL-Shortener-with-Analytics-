import Link from "next/link";
import LandingPage, { Bullets } from "@/components/LandingPage";
import { offerSummary, PLANS } from "@/lib/plans";
import { GUEST_DAILY_LIMIT } from "@/lib/rateLimit";

// /free-url-shortener: for "free url shortener", "url shortener without sign up".
// The numbers come from lib/plans.js and lib/rateLimit.js, so this page
// always shows the same limits the app enforces.
const path = "/free-url-shortener";
const title = "Free URL Shortener: No Sign-up Needed · CometURL";
const description =
  "Shorten a link free, with or without an account. Custom short names, a QR code for every link and click analytics on the free plan. No credit card.";

export const metadata = {
  title,
  description,
  alternates: { canonical: path },
  openGraph: { title, description, url: path },
  twitter: { title, description },
};

const STEPS = [
  ["Paste your long link", "Put the full address (starting with https://) in the box at the top of this page."],
  ["Pick a short name (optional)", "Open \"Advanced options\" to choose your own name, like /my-event, instead of random letters."],
  ["Press Shorten", "Your short link and its QR code appear at once. Copy it or share it straight away."],
  ["Sign up to keep it", "A free account saves your links, shows their clicks and lets you edit them later."],
];

// Guest vs free account vs Pro. Every row is a real limit or feature in the code.
const PLAN_ROWS = [
  ["Short links a day", `${GUEST_DAILY_LIMIT}`, `${PLANS.free.dailyLinks}`, `${PLANS.pro.dailyLinks}`],
  ["Custom short name", "Yes", "Yes", "Yes"],
  ["QR code with colours and logo", "Yes", "Yes", "Yes"],
  ["Click analytics", "No", "Yes", "Yes"],
  ["Edit or delete a link later", "No", "Yes", "Yes"],
  ["Expiry date and click limit", "No", "Yes", "Yes"],
  ["Tracked clicks a month", "No", PLANS.free.monthlyTrackedClicks.toLocaleString("en-IN"), PLANS.pro.monthlyTrackedClicks.toLocaleString("en-IN")],
  ["API keys", "No", `${PLANS.free.apiKeys}`, `${PLANS.pro.apiKeys}`],
  ["Your own domain (go.yourbrand.com)", "No", "No", `${PLANS.pro.customDomains}`],
  ["CSV export of analytics", "No", "No", "Yes"],
];

const FAQ = [
  ["Do I need an account to shorten a link?", `No. Anyone can shorten up to ${GUEST_DAILY_LIMIT} links a day without signing up. A free account raises that to ${PLANS.free.dailyLinks} a day and saves your links.`],
  ["Do free short links expire?", "No. A link keeps working until you delete it, or until it reaches an expiry date or click limit you set yourself in the dashboard or the API (logged-in users only). Links found to be harmful are blocked."],
  ["Is there a catch, like ads before the redirect?", "No. Visitors go straight to your destination, with no ad page in between. The only page in between is a warning if a link was found to be unsafe."],
  ["What does Pro cost?", `Pro is ₹${PLANS.pro.priceInr} a month: ${PLANS.pro.dailyLinks} links a day, ${PLANS.pro.customDomains} custom domains and CSV export. ${PLANS.business.name} (₹${PLANS.business.priceInr} a month) allows ${PLANS.business.dailyLinks.toLocaleString("en-IN")} links a day. ${offerSummary()} See the pricing page for details.`],
  ["Can I use my own domain?", `On ${PLANS.pro.name} and ${PLANS.business.name}, yes (for example go.yourbrand.com). On the free plan, short links use CometURL's own domain; you can choose the part after the slash.`],
];

export default function FreeUrlShortenerPage() {
  return (
    <LandingPage
      path={path}
      name="CometURL Free URL Shortener"
      description={description}
      hero={{
        badge: "Free URL shortener · No sign-up needed",
        title: "Shorten any link free,",
        highlight: "no account needed",
        subtitle: "Paste a long link, pick a short name if you like, and get a short link with a QR code in seconds.",
      }}
      stepsTitle="How to shorten a link for free"
      steps={STEPS}
      sections={[
        {
          heading: "What is free, with and without an account",
          body: (
            <>
              <div className="overflow-x-auto rounded-2xl border border-white/10">
                <table className="w-full text-left text-sm">
                  <thead className="bg-white/5 text-zinc-200">
                    <tr>
                      <th scope="col" className="px-4 py-3">Feature</th>
                      <th scope="col" className="px-4 py-3">No account</th>
                      <th scope="col" className="px-4 py-3">Free account</th>
                      <th scope="col" className="px-4 py-3">Pro</th>
                    </tr>
                  </thead>
                  <tbody>
                    {PLAN_ROWS.map(([feature, ...values]) => (
                      <tr key={feature} className="border-t border-white/10">
                        <td className="px-4 py-3">{feature}</td>
                        {values.map((value, index) => (
                          <td key={index} className={`px-4 py-3 ${value === "No" ? "text-zinc-500" : "text-emerald-300"}`}>
                            {value}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-sm text-zinc-400">
                Daily limits reset at midnight India time. Pro and Business are free until 31 Dec 2026 in our launch offer: see{" "}
                <Link href="/pricing" className="text-orange-300 hover:underline">pricing</Link>.
              </p>
            </>
          ),
        },
        {
          heading: "Free does not mean careless",
          body: (
            <Bullets
              items={[
                "The website behind every link is checked with Cloudflare's malware and phishing filter before the short link is made, so it's harder to use free links for phishing.",
                "Bots and link previews (WhatsApp, Slack, crawlers) are not counted as clicks, so your numbers stay honest.",
                "We never store visitors' IP addresses, and raw click data is deleted after 180 days.",
                "Short names are case-insensitive: /Fest and /fest open the same link.",
              ]}
            />
          ),
        },
        {
          heading: "Good to know before you start",
          body: (
            <Bullets
              items={[
                "Links made without an account can't be edited or tracked later. Sign up first if you want analytics.",
                "On the free plan, short links use CometURL's domain. Your own branded domain needs Pro or Business.",
                "A short name must be 3 to 30 characters, and some words (like /login or /pricing) are reserved for the site.",
              ]}
            />
          ),
        },
      ]}
      faqTitle="Free URL shortener questions"
      faq={FAQ}
    />
  );
}
