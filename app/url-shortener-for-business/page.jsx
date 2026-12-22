import Link from "next/link";
import LandingPage, { Bullets } from "@/components/LandingPage";
import { offerSummary, PLANS } from "@/lib/plans";

// /url-shortener-for-business: for "url shortener for business".
// Honest about what fits a business today and what is not built yet
// (teams), so nobody signs up expecting something missing.
const path = "/url-shortener-for-business";
const title = "URL Shortener for Business: What Fits Today · CometURL";
const description =
  "Short links for shops, startups and marketers: REST API, honest analytics, branded QR codes, smart routing, safety checks and CSV export. See what fits today.";

export const metadata = {
  title,
  description,
  alternates: { canonical: path },
  openGraph: { title, description, url: path },
  twitter: { title, description },
};

const STEPS = [
  ["Start on the free plan", `Sign up and try it with real campaigns: ${PLANS.free.dailyLinks} links a day and ${PLANS.free.apiKeys} API keys.`],
  ["Connect your systems", "Create an API key with only the scopes you need and create links from your website, app or scripts."],
  ["Print and share", "Use QR codes in your brand colours with your logo on packaging, menus, flyers and shop counters."],
  ["Report on results", "Compare channels in the analytics, and on Pro or Business download a link's numbers as CSV for your own reports."],
];

// What a business can use today vs what is not built yet.
const AVAILABLE = [
  ["REST API", `Scoped API keys, OpenAPI spec, live docs, rate-limit headers. ${PLANS.free.apiPerMinute} requests a minute on Free, ${PLANS.pro.apiPerMinute} on Pro, ${PLANS.business.apiPerMinute.toLocaleString("en-IN")} on Business.`],
  ["Your own domain", `Links on go.yourbrand.com: ${PLANS.pro.customDomains} domains on Pro, ${PLANS.business.customDomains} on Business.`],
  ["Honest analytics", "Bots and link previews filtered out; unique visitors, QR scans, countries, devices, browsers, referrers."],
  ["Branded QR codes", "Your colours and logo, contrast check, PNG up to 1024 px, no watermark."],
  ["Smart routing", "Device, OS and country rules, A/B split between up to 4 pages, scheduled start, fallback page."],
  ["Safety", "Malware and phishing checks, Link Guardian risk scores, abuse reports, account activity log."],
  ["CSV export", "A link's daily numbers and breakdowns as a CSV file (Pro and Business)."],
];

const NOT_YET = [
  "Team workspaces and shared accounts: each account belongs to one person.",
  "Ready-made integrations with other tools: connect through the REST API instead.",
];

const FAQ = [
  ["Is CometURL ready for my business?", "If you need short links, QR codes, analytics, an API and links on your own domain, yes. If you need a shared team account, not yet."],
  ["How many links can we make?", `${PLANS.free.dailyLinks} a day on Free, ${PLANS.pro.dailyLinks} on Pro (₹${PLANS.pro.priceInr} a month) and ${PLANS.business.dailyLinks.toLocaleString("en-IN")} on Business (₹${PLANS.business.priceInr} a month). ${offerSummary()}`],
  ["Can we create links from our own system?", "Yes. Use the REST API with an API key. Each key has scopes (for example only creating links), and you can revoke it any time."],
  ["What do you store about our customers who click?", "No IP addresses: only a salted one-day hash to count unique visitors. Raw click data is deleted after 180 days. See our privacy policy."],
  ["What stops someone using our brand in a scam link?", "The website behind every link is checked with Cloudflare's malware and phishing filter when the link is made, and every week while people use it. Anyone can report a harmful link, and harmful links are blocked."],
];

export default function UrlShortenerForBusinessPage() {
  return (
    <LandingPage
      path={path}
      name="CometURL for Business"
      description={description}
      hero={{
        badge: "URL shortener for business",
        title: "Short links your business",
        highlight: "can build on",
        subtitle: "An API, honest analytics, branded QR codes and built-in safety. Here is what fits today, and what doesn't yet.",
      }}
      stepsTitle="How to roll out short links in your business"
      steps={STEPS}
      sections={[
        {
          heading: "What a business can use today",
          body: (
            <dl className="grid gap-3 sm:grid-cols-2">
              {AVAILABLE.map(([name, text]) => (
                <div key={name} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <dt className="font-semibold text-zinc-100">{name}</dt>
                  <dd className="mt-1 text-sm">{text}</dd>
                </div>
              ))}
            </dl>
          ),
        },
        {
          heading: "What is not available yet",
          body: (
            <>
              <Bullets items={NOT_YET} />
              <p className="text-sm text-zinc-400">
                If one of these is a must for you, CometURL is not the right fit today. Everything that is available is listed
                on our <Link href="/features" className="text-orange-300 hover:underline">features page</Link>.
              </p>
            </>
          ),
        },
        {
          heading: "Ways businesses use short links",
          body: (
            <Bullets
              items={[
                "Shops and restaurants: a QR code on the counter or menu that you can point to a new page without reprinting.",
                "App makers: one link that sends iPhone users to the App Store and Android users to Google Play.",
                "Marketing: one short link per channel, plus UTM tags, to see which channel brings visitors.",
                "Developers: create links for orders, tickets or receipts from your own backend through the API.",
              ]}
            />
          ),
        },
      ]}
      faqTitle="Questions from businesses"
      faq={FAQ}
    />
  );
}
