import LandingPage, { Bullets } from "@/components/LandingPage";
import UtmLinkBuilder from "@/components/UtmLinkBuilder";

// /utm-link-builder: for "utm builder", "utm link generator",
// "campaign url builder". The builder (components/UtmLinkBuilder.jsx) runs
// in the browser; "Shorten it" puts the tagged link in the shortener above.
const path = "/utm-link-builder";
const title = "Free UTM Link Builder: Tag & Shorten URLs · CometURL";
const description =
  "Build UTM-tagged links for Google Analytics: source, medium, campaign, term and content. Copy the URL or shorten it into a clean, trackable short link.";

export const metadata = {
  title,
  description,
  alternates: { canonical: path },
  openGraph: { title, description, url: path },
  twitter: { title, description },
};

const STEPS = [
  ["Paste your page's URL", "The full address of the page people should land on, starting with https://."],
  ["Fill in the tags", "At least source, medium and campaign. Use the quick-fill buttons for common channels."],
  ["Copy or shorten", "Copy the long tagged URL, or press \"Shorten it\" to turn it into a short link at the top of the page."],
  ["Check your reports", "In Google Analytics (or your site's analytics), look at traffic by source, medium and campaign."],
];

// The five UTM parameters, with examples.
const PARAMS = [
  ["utm_source", "Who sends the traffic: the site, app or place.", "instagram, newsletter, poster"],
  ["utm_medium", "The kind of channel.", "social, email, cpc, qr"],
  ["utm_campaign", "The campaign, product or event.", "diwali-sale-2026"],
  ["utm_term", "Optional. The paid search keyword.", "running-shoes"],
  ["utm_content", "Optional. Which ad, button or link, when you test versions.", "story-link, banner-a"],
];

const FAQ = [
  ["What is a UTM link?", "A normal link with extra tags at the end (?utm_source=…&utm_medium=…). Analytics tools like Google Analytics read them to show where visitors came from."],
  ["Which UTM tags do I need?", "Source, medium and campaign cover most cases. Term is for paid search keywords and content is for telling two ads or buttons apart."],
  ["Why shorten a UTM link?", "Tagged links are long and look messy in posts, chats and print. A short link hides the tags, gets a QR code, and adds its own click counts."],
  ["Does this tool store my links?", "No. The builder runs in your browser. Nothing is sent to us unless you shorten the link."],
  ["Why are my values lower case?", "Analytics tools treat \"Instagram\" and \"instagram\" as two different sources. The builder makes every value lower case and turns spaces into dashes so your reports stay together."],
  ["Can I add UTM tags in the dashboard too?", "Yes. When you create a link in the dashboard, open \"UTM tags\" to add source, medium and campaign before shortening."],
];

export default function UtmLinkBuilderPage() {
  return (
    <LandingPage
      path={path}
      name="CometURL UTM Link Builder"
      description={description}
      hero={{
        badge: "Free UTM link builder",
        title: "Tag your campaign links,",
        highlight: "then make them short",
        subtitle: "Build a UTM link below for Google Analytics, then shorten it here into a clean link with its own QR code.",
      }}
      tool={<UtmLinkBuilder />}
      stepsTitle="How to build a UTM link"
      steps={STEPS}
      sections={[
        {
          heading: "The five UTM parameters",
          body: (
            <div className="overflow-x-auto rounded-2xl border border-white/10">
              <table className="w-full text-left text-sm">
                <thead className="bg-white/5 text-zinc-200">
                  <tr>
                    <th scope="col" className="px-4 py-3">Tag</th>
                    <th scope="col" className="px-4 py-3">What it means</th>
                    <th scope="col" className="px-4 py-3">Examples</th>
                  </tr>
                </thead>
                <tbody>
                  {PARAMS.map(([tag, meaning, examples]) => (
                    <tr key={tag} className="border-t border-white/10">
                      <td className="px-4 py-3 font-mono text-orange-200">{tag}</td>
                      <td className="px-4 py-3">{meaning}</td>
                      <td className="px-4 py-3 text-zinc-400">{examples}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ),
        },
        {
          heading: "Good habits for UTM tags",
          body: (
            <Bullets
              items={[
                "Agree on names with your team (always \"instagram\", never \"IG\" one day and \"insta\" the next).",
                "Use a new campaign name for each campaign, and keep the same source and medium names across campaigns.",
                "Never put UTM tags on links inside your own website: they overwrite where the visitor really came from.",
                "Don't put personal data (names, emails, phone numbers) in UTM values; they show up in analytics reports.",
              ]}
            />
          ),
        },
        {
          heading: "UTM tags and short link analytics together",
          body: (
            <p>
              UTM tags are read by the analytics on <em>your</em> website. A CometURL short link also counts its own clicks,
              unique visitors and QR scans, before the visitor even reaches your site. With a free account you get both views
              of the same campaign.
            </p>
          ),
        },
      ]}
      faqTitle="UTM link questions"
      faq={FAQ}
    />
  );
}
