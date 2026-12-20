import Link from "next/link";
import LandingPage, { Bullets } from "@/components/LandingPage";
import { BULK_MAX_ITEMS } from "@/lib/bulk";
import { PLANS } from "@/lib/plans";

// /bulk-url-shortener: for "bulk url shortener", "shorten multiple links".
// Only facts about how bulk works on CometURL (app/api/links/bulk/route.js,
// app/dashboard/links/bulk/page.jsx). Limits are read from lib/plans.js and
// lib/bulk.js so this page can't drift from the real numbers.
const path = "/bulk-url-shortener";
const title = "Bulk URL Shortener: Shorten Many Links at Once from a List or CSV · CometURL";
const description =
  `Shorten up to ${BULK_MAX_ITEMS} links at once on CometURL. Paste a list or upload a CSV, add custom aliases, then copy the short links or download the results as CSV. Free account.`;

export const metadata = {
  title,
  description,
  alternates: { canonical: path },
  openGraph: { title, description, url: path },
  twitter: { title, description },
};

const { free, pro, business } = PLANS;

const STEPS = [
  ["Make a free account", "Bulk shortening is for logged-in users, so every link lands in your dashboard with its own analytics."],
  ["Paste a list or upload a CSV", `Open Bulk shorten in the dashboard. Put one URL per line, with an optional ",alias", up to ${BULK_MAX_ITEMS} links at a time.`],
  ["Check the preview", "Broken URLs, reserved or badly formed aliases and repeated aliases are flagged before anything is sent."],
  ["Shorten and download", "See a result for every row, copy any short link, or download all results as a CSV file."],
];

const CSV_EXAMPLE = `url,alias
https://example.com/summer-sale,summer-sale
https://example.com/blog/how-to-start
"https://example.com/search?tags=a,b",tagged`;

const FAQ = [
  ["Is bulk shortening free?", `Yes. It needs a free account. Every link you create in bulk counts towards your plan's daily links: ${free.dailyLinks} a day on ${free.name}, ${pro.dailyLinks} on ${pro.name}, ${business.dailyLinks.toLocaleString("en-IN")} on ${business.name}${pro.launchOffer ? " (Pro and Business are free during our launch offer)" : ""}.`],
  ["How many links can I shorten at once?", `Up to ${BULK_MAX_ITEMS} per batch, and up to 5 batches a minute. If your daily links run out part-way, the links before that are created and the rest are marked "daily limit reached", so nothing is half-done.`],
  ["What should my CSV file look like?", "One link per row: the URL in the first column and an optional custom alias in the second. A header row like url,alias is fine. Put a URL in double quotes if it contains a comma."],
  ["What if I already shortened one of the URLs?", "You get your existing short link back for that row instead of a second copy, and it does not use up a daily link."],
  ["Are the links checked for safety?", "Yes. Every URL goes through the same checks as a single link: Google Safe Browsing, our blocklist of other URL shorteners, and the Link Guardian risk score."],
  ["Can I export all my links?", "Yes. My links has an \"Export all links (CSV)\" button: short URL, destination, title, created date, total clicks and status for each link."],
  ["Can I do this from code instead?", "Yes. Create an API key in the dashboard and call the REST API (see /docs) for each link."],
];

const button = "rounded-xl px-6 py-3 font-semibold transition";

export default function BulkUrlShortenerPage() {
  return (
    <LandingPage
      path={path}
      name="CometURL Bulk URL Shortener"
      description={description}
      hero={{
        badge: "Bulk URL shortener",
        title: "Shorten a whole list of links,",
        highlight: "in one go",
        subtitle: `Paste up to ${BULK_MAX_ITEMS} URLs or upload a CSV in your free dashboard. Need just one link? Try it right here.`,
      }}
      stepsTitle="How bulk shortening works"
      steps={STEPS}
      sections={[
        {
          heading: "CSV and list format",
          body: (
            <>
              <p>Paste this into the bulk box, or save it as a .csv file and upload it. The header line and the alias column are optional.</p>
              <pre className="overflow-x-auto rounded-2xl border border-white/10 bg-white/5 p-4 font-mono text-sm text-zinc-200">
                {CSV_EXAMPLE}
              </pre>
              <p className="text-sm text-zinc-400">
                Aliases follow the normal rules: 3–30 characters, letters, digits and single hyphens.
              </p>
            </>
          ),
        },
        {
          heading: "What you get for every link",
          body: (
            <Bullets
              items={[
                "A short link with its own click analytics: country, device, browser and referrer.",
                "A QR code with your colours and logo, from the link's page in the dashboard.",
                "The same safety checks as any other link, before it is saved.",
                "A results file you can download right away, and a full export of all your links later.",
              ]}
            />
          ),
        },
        {
          heading: "Start shortening in bulk",
          body: (
            <div className="flex flex-wrap gap-3">
              <Link href="/signup" className={`${button} bg-white text-zinc-900 hover:scale-[1.03]`}>
                Create free account
              </Link>
              <Link href="/dashboard/links/bulk" className={`${button} border border-white/30 hover:bg-white/10`}>
                Open the bulk tool →
              </Link>
            </div>
          ),
        },
      ]}
      faqTitle="Bulk shortening questions"
      faq={FAQ}
    />
  );
}
