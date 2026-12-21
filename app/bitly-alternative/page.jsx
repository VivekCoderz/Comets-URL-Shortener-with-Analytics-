import Link from "next/link";
import LandingPage, { Bullets } from "@/components/LandingPage";
import { pageMetadata } from "@/lib/site";

// /bitly-alternative: for "bitly alternative", "free bitly alternative".
// Only facts about CometURL are stated; for other services we point people
// to their own pricing page instead of quoting limits that may change.
const path = "/bitly-alternative";
const title = "Free Bitly Alternative: Short Links, QR Codes & Analytics · CometURL";
const description =
  "Looking for a free Bitly alternative? CometURL gives you short links with custom names, QR codes with your logo, click analytics, smart routing and an API.";

export const metadata = pageMetadata({ title, description, path });

const STEPS = [
  ["Make a free account", "Sign up with email or Google. Guests can shorten links too, without an account."],
  ["Recreate your important links", "Paste each destination and choose the same custom name you used before, if it's free."],
  ["Update where you shared them", "Swap the new short links into your bio, website and campaigns."],
  ["Use the API for many links", "Create an API key in the dashboard and shorten links from your own code or tools."],
];

// What CometURL's free plan includes (keep in sync with /pricing and lib/plans).
const INCLUDED = [
  ["Custom short names (aliases)", "Yes"],
  ["QR codes with your colours and logo", "Yes, PNG download, no watermark"],
  ["Click analytics (unique visitors, country, device, referrer)", "Yes"],
  ["Edit where a link goes", "Yes"],
  ["Expiry date, click limit, password", "Yes"],
  ["Device / country routing and A/B split", "Yes"],
  ["Link safety checks (Google Safe Browsing + risk score)", "Yes"],
  ["Developer REST API", "Yes, with API keys"],
  ["Price", "Free (Pro and Business, with custom domains and higher limits, are also free during our launch offer)"],
];

const FAQ = [
  ["Is CometURL really free?", "Yes. The free plan includes short links, custom names, QR codes with logo, analytics and the API. Pro and Business, with custom domains and higher limits, are free too during our launch offer."],
  ["Can I move my existing Bitly links?", "A short link can't change its domain, so old bit.ly links keep pointing to Bitly. Create new CometURL links for your destinations and use them from now on."],
  ["Is CometURL better than Bitly?", "It depends on what you need. Bitly is a large, established service with many integrations. CometURL focuses on a generous free plan, QR codes, smart routing and link safety. Compare both for your use."],
  ["Do you have an API like Bitly?", "Yes. A REST API with API keys, rate limits, an OpenAPI spec and interactive docs at /docs."],
  ["Are my visitors' details safe?", "We never store a visitor's raw IP address, only a salted hash to count unique clicks. Raw click data is deleted after 180 days."],
];

export default function BitlyAlternativePage() {
  return (
    <LandingPage
      path={path}
      name="CometURL"
      description={description}
      hero={{
        badge: "Free Bitly alternative",
        title: "Everything you need from a shortener,",
        highlight: "on a free plan",
        subtitle: "Short links with your own names, QR codes with your logo, real analytics and an API. Try it right here.",
      }}
      stepsTitle="How to switch to CometURL"
      steps={STEPS}
      sections={[
        {
          heading: "What you get free on CometURL",
          body: (
            <>
              <div className="overflow-x-auto rounded-2xl border border-white/10">
                <table className="w-full text-left text-sm">
                  <thead className="bg-white/5 text-zinc-200">
                    <tr>
                      <th scope="col" className="px-4 py-3">Feature</th>
                      <th scope="col" className="px-4 py-3">CometURL free plan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {INCLUDED.map(([feature, value]) => (
                      <tr key={feature} className="border-t border-white/10">
                        <td className="px-4 py-3">{feature}</td>
                        <td className="px-4 py-3 text-emerald-300">{value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-sm text-zinc-400">
                Comparing? Check the current plans on Bitly&apos;s own pricing page, as limits change over time.
                Bitly is a trademark of its owner; CometURL is not connected to it.
              </p>
              <p>
                <Link href="/compare/bitly" className="font-semibold text-orange-300 underline hover:text-orange-200">
                  See the full comparison: CometURL vs Bitly
                </Link>
              </p>
            </>
          ),
        },
        {
          heading: "Why people choose CometURL",
          body: (
            <Bullets
              items={[
                "Smart routing: send iPhone users to the App Store and Android users to Play Store with one link.",
                "Link Guardian: every destination gets a risk score, and unsafe links are stopped before your visitors see them.",
                "Insights: a 7-day click forecast, spikes and the best hour to share, from your real data.",
                "Made in India: prices in rupees, charts in Indian time, and a Hindi guide.",
              ]}
            />
          ),
        },
      ]}
      faqTitle="Questions about switching"
      faq={FAQ}
    />
  );
}
