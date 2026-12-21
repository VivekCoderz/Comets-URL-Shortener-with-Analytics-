import LandingPage, { Bullets } from "@/components/LandingPage";

// /url-shortener-with-analytics: for "url shortener with analytics",
// "link click tracker". Describes what the analytics really show
// (components/LinkAnalytics.jsx, lib/stats.js, lib/insights.js) and how
// clicks are counted, so people know what the numbers mean.
const path = "/url-shortener-with-analytics";
const title = "URL Shortener with Click Analytics, Bot-Free · CometURL";
const description =
  "Track every short link: clicks per day, unique visitors, QR scans, countries, devices, browsers and referrers. Bots and link previews are not counted.";

export const metadata = {
  title,
  description,
  alternates: { canonical: path },
  openGraph: { title, description, url: path },
  twitter: { title, description },
};

const STEPS = [
  ["Make a free account", "Analytics belong to your account, so sign up (email or Google) before you shorten."],
  ["Shorten and share", "Create the link at the top of this page and share it, or print its QR code."],
  ["Open the link's analytics", "In the dashboard, open a link to see its clicks for the last 7, 30 or 90 days."],
  ["Read the insights", "The overview shows your trend, unusual spikes and the best hour to share, from your own clicks."],
];

// What is shown, per link. Keep in sync with components/LinkAnalytics.jsx.
const METRICS = [
  ["Total clicks", "Real visits, after bots and link previews are removed."],
  ["Unique clicks", "Different visitors per day, counted with a salted one-day hash instead of storing IP addresses."],
  ["QR scans", "Visits that came from the link's QR code, counted apart from normal clicks."],
  ["Refreshes", "Quick repeat opens by the same person, shown separately so they don't inflate your clicks."],
  ["Clicks per day", "A chart for the last 7, 30 or 90 days, in Indian time, with every day shown (also days with 0)."],
  ["Countries, devices, browsers, referrers", "Charts showing where visitors are, what they use and which site sent them."],
  ["Operating systems", "Included in the analytics API answer and in the Pro CSV export."],
];

const FAQ = [
  ["Do I need an account to see analytics?", "Yes. Links made without an account still work, but they have no owner, so nobody can see their analytics. A free account is enough."],
  ["Why are my numbers lower than another tool's?", "We don't count bots or the previews WhatsApp, Slack and others fetch when a link is pasted, and quick refreshes are kept apart. Other tools may count those as clicks."],
  ["Do you store my visitors' IP addresses?", "No. Only a salted one-day hash is kept to count unique visitors, and raw click data is deleted after 180 days."],
  ["Can I export the data?", "Pro accounts can download a link's daily numbers and breakdowns as a CSV file. Pro is free until 31 Dec 2026 in our launch offer."],
  ["Can I read analytics from my own app?", "Yes. The REST API has an analytics endpoint for each link (API key scope analytics:read). See /docs."],
  ["Are the insights made by AI?", "No. The trend, forecast, spikes and best hour are plain calculations on your real click counts, and the forecast only appears when there are enough days of data."],
];

export default function UrlShortenerWithAnalyticsPage() {
  return (
    <LandingPage
      path={path}
      name="CometURL Link Analytics"
      description={description}
      hero={{
        badge: "URL shortener with analytics",
        title: "Know who clicked,",
        highlight: "not just how many",
        subtitle: "Short links with honest click analytics: unique visitors, QR scans, countries, devices and referrers.",
      }}
      stepsTitle="How to track clicks on a short link"
      steps={STEPS}
      sections={[
        {
          heading: "What you see for every link",
          body: (
            <dl className="grid gap-3 sm:grid-cols-2">
              {METRICS.map(([name, text]) => (
                <div key={name} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <dt className="font-semibold text-zinc-100">{name}</dt>
                  <dd className="mt-1 text-sm">{text}</dd>
                </div>
              ))}
            </dl>
          ),
        },
        {
          heading: "Smart insights from your own data",
          body: (
            <Bullets
              items={[
                "Week over week: this week's clicks compared with the week before.",
                "7-day forecast: an estimate from the trend of the last 28 days, with the range it usually misses by. Shown only with enough history.",
                "Spikes: days far above your normal level, so you can see which post or event worked.",
                "Best hour and best weekday to share, in Indian time.",
              ]}
            />
          ),
        },
        {
          heading: "Make the numbers useful",
          body: (
            <Bullets
              items={[
                "Make a separate short link per channel (Instagram, WhatsApp, poster) to compare them side by side.",
                "Add UTM tags too, so the analytics on your own website see the source. Our UTM link builder makes them.",
                "Use the QR code for print: scans are counted apart, so you know how much the poster brought.",
              ]}
            />
          ),
        },
      ]}
      faqTitle="Link analytics questions"
      faq={FAQ}
    />
  );
}
