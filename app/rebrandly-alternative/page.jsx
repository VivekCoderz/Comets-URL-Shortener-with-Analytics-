import Link from "next/link";
import LandingPage, { Bullets } from "@/components/LandingPage";
import { offerSummary, PLANS } from "@/lib/plans";

// /rebrandly-alternative: for "rebrandly alternative". People searching this
// care about branded links. Custom domains are on Pro and Business (not Free),
// so the page says which plan has them and explains the branding every plan
// has (custom names, QR codes with your logo). No claims about Rebrandly itself.
const { free, pro, business } = PLANS;
const path = "/rebrandly-alternative";
const title = "Rebrandly Alternative for Branded Names & QR · CometURL";
const description =
  `Looking at Rebrandly alternatives? CometURL offers your own short domain (${pro.customDomains} on ${pro.name}), custom short names, QR codes with your logo, analytics and an API.`;

export const metadata = {
  title,
  description,
  alternates: { canonical: path },
  openGraph: { title, description, url: path },
  twitter: { title, description },
};

const STEPS = [
  ["Plan your link names", "Pick short, readable names your audience will recognise, like /summer-sale or /menu."],
  ["Create the links", "Shorten each destination with its custom name. Taken names show an error, so try a variation."],
  ["Brand the QR codes", "Use your brand colours and upload your logo; a contrast check warns you if it won't scan well."],
  ["Track and adjust", "Watch clicks and scans in the dashboard, and change destinations without changing the link."],
];

// What "branding" means on CometURL today, and what it does not mean.
const BRANDING = [
  ["Your own domain (links.yourbrand.com)", `${pro.name}: ${pro.customDomains} domains, ${business.name}: ${business.customDomains}. Not on ${free.name}.`, true],
  ["Custom name after the slash (/your-name)", "Yes, 3 to 30 characters", true],
  ["QR codes in your colours with your logo", "Yes, PNG up to 1024 px, no watermark", true],
  ["Link titles to keep your list organised", "Yes", true],
  ["Change the destination without a new link", "Yes", true],
  ["Shared team workspace", "Not available yet", false],
];

const FAQ = [
  ["Can I use my own domain on CometURL?", `Yes, on ${pro.name} (up to ${pro.customDomains} domains) and ${business.name} (up to ${business.customDomains}). Add a subdomain like go.yourbrand.com on the Domains page and point it to us with one DNS record. On ${free.name}, links use CometURL's domain.`],
  ["Then how can my links look branded?", "Choose the name after the slash (for example /yourbrand-sale) and give QR codes your colours and logo."],
  ["Can I move my Rebrandly links?", "A short link stays with the domain it was made on, so your existing links keep working where they are. Create new CometURL links for new campaigns."],
  ["Do you have an API for creating links?", "Yes. A REST API with scoped API keys, an OpenAPI spec and live docs at /docs."],
  ["Is CometURL free?", `Yes, the free plan includes custom names, branded QR codes, analytics and the API. ${pro.name} (₹${pro.priceInr}/month) and ${business.name} (₹${business.priceInr}/month) add custom domains, higher limits and CSV export. ${offerSummary()}`],
];

export default function RebrandlyAlternativePage() {
  return (
    <LandingPage
      path={path}
      name="CometURL"
      description={description}
      hero={{
        badge: "Rebrandly alternative",
        title: "Readable short names,",
        highlight: "QR codes in your brand",
        subtitle: "Pick the name after the slash, put your logo on the QR code and track every click. Try it right here.",
      }}
      stepsTitle="How to make branded-looking links on CometURL"
      steps={STEPS}
      sections={[
        {
          heading: "What branding you get, honestly",
          body: (
            <>
              <div className="overflow-x-auto rounded-2xl border border-white/10">
                <table className="w-full text-left text-sm">
                  <thead className="bg-white/5 text-zinc-200">
                    <tr>
                      <th scope="col" className="px-4 py-3">Branding feature</th>
                      <th scope="col" className="px-4 py-3">CometURL today</th>
                    </tr>
                  </thead>
                  <tbody>
                    {BRANDING.map(([feature, value, available]) => (
                      <tr key={feature} className="border-t border-white/10">
                        <td className="px-4 py-3">{feature}</td>
                        <td className={`px-4 py-3 ${available ? "text-emerald-300" : "text-zinc-500"}`}>{value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-sm text-zinc-400">
                Comparing? Check the current plans on Rebrandly&apos;s own pricing page, as limits change over time.
                Rebrandly is a trademark of its owner; CometURL is not connected to it.
              </p>
              <p>
                <Link href="/compare/rebrandly" className="font-semibold text-orange-300 underline hover:text-orange-200">
                  See the full comparison: CometURL vs Rebrandly
                </Link>
              </p>
            </>
          ),
        },
        {
          heading: "What else comes with every link",
          body: (
            <Bullets
              items={[
                "Analytics without bots and link previews: unique visitors, QR scans, country, device, browser and referrer.",
                "Smart routing: send each device or country to its own page, or split visitors between up to 4 versions (A/B test).",
                "Link rules: a password and a scheduled start time in the dashboard, plus an expiry date or click limit through the API.",
                <span key="safety">
                  Safety: Cloudflare&apos;s malware and phishing filter and a Link Guardian risk score for every destination. See{" "}
                  <Link href="/features" className="text-orange-300 hover:underline">all features</Link>.
                </span>,
              ]}
            />
          ),
        },
      ]}
      faqTitle="Questions about switching from Rebrandly"
      faq={FAQ}
    />
  );
}
