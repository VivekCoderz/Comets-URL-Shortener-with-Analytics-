import Link from "next/link";
import JsonLd from "@/components/JsonLd";
import PublicPage from "@/components/PublicPage";
import { appJsonLd, pageMetadata } from "@/lib/site";

// /features: everything CometURL does, written for people comparing URL
// shorteners (and for search engines). Every item here exists in the app.
const title = "Features: Short Links, QR Codes & Analytics · CometURL";
const description =
  "Custom short links, branded QR codes, bot-free click analytics, smart routing, A/B tests, link safety checks and a REST API. Free to start.";

export const metadata = pageMetadata({ title, description, path: "/features" });

const GROUPS = [
  {
    title: "Short links",
    icon: "🔗",
    items: [
      ["Custom aliases", "cometurl.vercel.app/your-event instead of random letters. Case-insensitive, so /Fest and /fest are the same."],
      ["No sign-up needed", "Anyone can shorten a link. A free account saves your links and their analytics."],
      ["Expiry and click limits", "Stop a link after a date or after a number of clicks, with an exact count even when many people click at once."],
      ["Password protection", "Only people with the password can open the link. Repeated wrong guesses are locked out."],
      ["Edit any time", "Change where a link goes, turn it off or on, without changing the short link or the QR code."],
      ["Your own domain (Pro and Business)", "Share links like go.yourbrand.com/sale: up to 10 domains on Pro, 25 on Business."],
    ],
  },
  {
    title: "QR codes",
    icon: "🎨",
    items: [
      ["Your colours and logo", "Design the QR code to match your brand. A contrast check makes sure it still scans."],
      ["PNG, SVG and JPG", "PNG and JPG from 128 to 1024 pixels for screens and slides, SVG for posters and menus of any size."],
      ["Scan tracking", "QR scans are counted separately from normal clicks."],
    ],
  },
  {
    title: "Analytics",
    icon: "📊",
    items: [
      ["Honest numbers", "Bots and link previews (WhatsApp, Slack, crawlers) are filtered out, and refreshes are counted separately."],
      ["Who, where, how", "Clicks per day, unique visitors, countries, devices, browsers and referrers, in Indian time."],
      ["Smart insights", "Week-over-week trend, a 7-day forecast, spikes and the best hour to share, worked out from your real clicks."],
      ["Privacy first", "IP addresses are never stored; raw click data is deleted after 180 days."],
      ["CSV export (Pro and Business)", "Download a link's analytics for your own reports."],
    ],
  },
  {
    title: "Smart routing",
    icon: "🧭",
    items: [
      ["Device, OS and country rules", "Send iPhone users to the App Store and Android users to Google Play, or each country to its own page."],
      ["A/B testing", "Split visitors between up to 4 pages and compare real clicks per version."],
      ["Scheduled launch and fallback", "The link goes live at the time you choose, and expired links can send people to a fallback page."],
    ],
  },
  {
    title: "Safety",
    icon: "🛡️",
    items: [
      ["Malware and phishing filter", "The website behind every link is checked with Cloudflare's filter when the link is created, and again every week while people use it. Harmful links are blocked."],
      ["Link Guardian", "A risk score with plain reasons (look-alike brands, raw IP addresses, program downloads) for every link you own."],
      ["Abuse reports", "Anyone can report a harmful link, and the owner sees it at once."],
      [
        "Link preview",
        "Preview any short link: cometurl.vercel.app/preview/<code> shows where it goes, whether it is active and any safety warning, without opening it. Password-protected and blocked links keep their destination hidden.",
      ],
      ["Broken-link checker", "Check a link's destination from its details page: working, redirecting, broken (404 and other errors) or unreachable."],
      ["Account activity", "See every login, failed login and change on your account."],
    ],
  },
  {
    title: "For developers",
    icon: "⚙️",
    items: [
      ["REST API", "Create links and read analytics from your own app with scoped API keys."],
      ["OpenAPI spec and live docs", "Try every endpoint in the browser at /docs."],
      ["Rate-limit headers", "60 requests a minute on Free, 600 on Pro, 2,000 on Business, with X-RateLimit headers on every answer."],
    ],
  },
];

export default function FeaturesPage() {
  return (
    <PublicPage
      eyebrow="Features"
      title="Everything you need to share links"
      intro="Short links, QR codes, honest analytics and built-in safety. Free to start, no credit card."
      width="max-w-6xl"
      breadcrumbs={[{ name: "Home", path: "/" }, { name: "Features", path: "/features" }]}
    >
      <JsonLd data={appJsonLd({ description, path: "/features" })} />
      <div className="grid gap-6 md:grid-cols-2">
        {GROUPS.map((group) => (
          <section key={group.title} aria-labelledby={`f-${group.title}`} className="rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur">
            <h2 id={`f-${group.title}`} className="flex items-center gap-2 text-xl font-semibold">
              <span aria-hidden="true">{group.icon}</span> {group.title}
            </h2>
            <dl className="mt-4 flex flex-col gap-3">
              {group.items.map(([name, text]) => (
                <div key={name}>
                  <dt className="font-medium">{name}</dt>
                  <dd className="text-sm text-zinc-300">{text}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link href="/" className="rounded-xl bg-linear-to-r from-orange-500 to-orange-600 px-6 py-3 font-semibold hover:opacity-90">
          Shorten a link now
        </Link>
        <Link href="/pricing" className="rounded-xl border border-white/20 px-6 py-3 font-semibold hover:bg-white/10">
          See pricing
        </Link>
      </div>
    </PublicPage>
  );
}
