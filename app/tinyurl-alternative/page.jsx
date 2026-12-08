import Link from "next/link";
import LandingPage, { Bullets } from "@/components/LandingPage";
import { PLANS } from "@/lib/plans";
import { GUEST_DAILY_LIMIT } from "@/lib/rateLimit";

// /tinyurl-alternative: for "tinyurl alternative". People searching this
// usually want quick, no-fuss shortening. Like /bitly-alternative, we only
// state facts about CometURL and send readers to TinyURL's own pricing page
// instead of quoting its limits.
const path = "/tinyurl-alternative";
const title = "TinyURL Alternative: Quick Short Links + Stats · CometURL";
const description =
  "A simple TinyURL alternative: shorten without signing up, pick your own short name, get a QR code, and see who clicked with a free account.";

export const metadata = {
  title,
  description,
  alternates: { canonical: path },
  openGraph: { title, description, url: path },
  twitter: { title, description },
};

const STEPS = [
  ["Paste and shorten", "Use the box at the top. No sign-up needed for a quick link."],
  ["Name it", "Open \"Advanced options\" and choose a readable name like /team-meeting."],
  ["Grab the QR code", "Every short link comes with a QR code you can colour, add a logo to and download."],
  ["Sign up when you want stats", "A free account shows clicks by day, country, device and referrer for the links you make."],
];

const FAQ = [
  ["Can I shorten links without an account, like on TinyURL?", `Yes. Paste a link at the top of this page. Without an account you can make up to ${GUEST_DAILY_LIMIT} links a day.`],
  ["Can I choose my own short name?", "Yes, 3 to 30 characters (letters, numbers and dashes). Names are case-insensitive, so /Team and /team are the same link."],
  ["Will my old TinyURL links move over?", "No. A short link belongs to the domain it was made on, so your existing TinyURL links keep pointing through TinyURL. Make new CometURL links from now on."],
  ["Is there an ad page before the redirect?", "No. Visitors go straight to your destination. The only page in between is a warning when a link was found to be unsafe, or a password page if you added one."],
  ["How do I see how many people clicked?", `Make a free account. Your links get analytics, and you can make up to ${PLANS.free.dailyLinks} links a day.`],
];

export default function TinyUrlAlternativePage() {
  return (
    <LandingPage
      path={path}
      name="CometURL"
      description={description}
      hero={{
        badge: "TinyURL alternative",
        title: "Quick short links,",
        highlight: "now with real stats",
        subtitle: "As fast as pasting and pressing Shorten. Add a free account when you want to know who clicked.",
      }}
      stepsTitle="How to make a quick short link"
      steps={STEPS}
      sections={[
        {
          heading: "Still simple, with a bit more inside",
          body: (
            <Bullets
              items={[
                "No sign-up for a quick link: paste, shorten, copy.",
                "A QR code for every link, with your colours and logo, and no watermark.",
                "With a free account: clicks per day, unique visitors, country, device, browser and referrer.",
                "Change where a link points later, without changing the short link or reprinting the QR code.",
                "Every destination checked with Google Safe Browsing, so a short link can't easily hide a phishing page.",
              ]}
            />
          ),
        },
        {
          heading: "When CometURL may not fit",
          body: (
            <>
              <Bullets
                items={[
                  "You need links on your own domain: custom domains are not available on CometURL yet.",
                  `You need more than ${PLANS.pro.dailyLinks} new links a day: that is the Pro limit today.`,
                  "You share one account with a team: there are no team workspaces yet.",
                ]}
              />
              <p className="text-sm text-zinc-400">
                Comparing? Check the current plans on TinyURL&apos;s own pricing page, as limits change over time. TinyURL
                is a trademark of its owner; CometURL is not connected to it.
              </p>
              <p>
                <Link href="/compare/tinyurl" className="font-semibold text-orange-300 underline hover:text-orange-200">
                  See the full comparison: CometURL vs TinyURL
                </Link>
              </p>
            </>
          ),
        },
      ]}
      faqTitle="Questions about switching from TinyURL"
      faq={FAQ}
    />
  );
}
