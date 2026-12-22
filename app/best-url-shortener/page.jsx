import Link from "next/link";
import LandingPage from "@/components/LandingPage";
import { offerSummary, PLANS } from "@/lib/plans";

// /best-url-shortener: for "best url shortener". We do NOT claim to be the
// best: the page is a buyer's checklist, with CometURL's honest answer to
// each point (limitations included), so people can compare any service.
const path = "/best-url-shortener";
const title = "Best URL Shortener? A Buyer's Checklist · CometURL";
const description =
  "What to check before you pick a URL shortener: redirect type, honest analytics, privacy, safety, QR codes, API and price. Plus how CometURL answers each point.";

export const metadata = {
  title,
  description,
  alternates: { canonical: path },
  openGraph: { title, description, url: path },
  twitter: { title, description },
};

const STEPS = [
  ["Write down what you need", "Is it a few links for a bio, QR codes for print, or thousands of links from your own app?"],
  ["Test the free plan", "Make a real link, open it on your phone and check what your visitor sees on the way."],
  ["Check the analytics", "Click your own link a few times and from a chat app, and see what gets counted."],
  ["Read the limits and the privacy policy", "Daily limits, what happens to old links, and what is stored about your visitors."],
];

// The checklist: [question, why it matters, CometURL's honest answer].
const CHECKLIST = [
  [
    "Which redirect does it use?",
    "A 301 is cached by browsers, so later edits and clicks may be missed. A 302 is checked on every visit.",
    "302 (temporary) for every link, so you can change the destination later and every visit is counted. If you want a permanent 301 for SEO, CometURL does not offer that option.",
  ],
  [
    "Are the analytics honest?",
    "Link previews in WhatsApp or Slack, and bots, can make a link look far more popular than it is.",
    "Bots and link previews are not counted, and quick refreshes by the same person are kept apart. You see clicks per day, unique visitors, QR scans, and charts by country, device, browser and referrer.",
  ],
  [
    "What does it store about visitors?",
    "Your visitors did not sign up for anything. A good shortener keeps as little as possible.",
    "IP addresses are never stored, only a salted one-day hash to count unique visitors. Raw click data is deleted after 180 days.",
  ],
  [
    "Does it protect people from bad links?",
    "Short links hide the destination, which scammers like. The service should check where links go.",
    "The website behind every link is checked with Cloudflare's malware and phishing filter when the link is made, and again every week while people use it. Link Guardian gives each of your links a risk score, and anyone can report a link.",
  ],
  [
    "Can it make QR codes you would print?",
    "A QR code should match your brand, still scan reliably, and keep working if the destination changes.",
    "Yes: your colours and logo, a contrast check, PNG from 128 to 1024 pixels, no watermark. Scans are counted apart from clicks.",
  ],
  [
    "Is there an API?",
    "If links are made by your app, website or scripts, you need keys and clear documentation.",
    `Yes: a REST API with scoped keys, an OpenAPI spec and live docs. ${PLANS.free.apiPerMinute} requests a minute on Free, ${PLANS.pro.apiPerMinute} on Pro, ${PLANS.business.apiPerMinute.toLocaleString("en-IN")} on Business.`,
  ],
  [
    "What does it really cost?",
    "Look at the daily or monthly link limits and which features are only on paid plans.",
    `Free: ${PLANS.free.dailyLinks} links a day. Pro (₹${PLANS.pro.priceInr} a month): ${PLANS.pro.dailyLinks} a day, ${PLANS.pro.customDomains} custom domains and CSV export. Business (₹${PLANS.business.priceInr} a month): ${PLANS.business.dailyLinks.toLocaleString("en-IN")} a day. ${offerSummary()}`,
  ],
  [
    "Can you use your own domain or work as a team?",
    "Brands often want links on their own domain, and teams want shared workspaces.",
    `Own domain: yes, on Pro (${PLANS.pro.customDomains} domains) and Business (${PLANS.business.customDomains}). Teams: not yet, each account is for one person.`,
  ],
];

const FAQ = [
  ["Is CometURL the best URL shortener?", "That depends on what you need. Use the checklist above with any service you are considering, including ours. Where CometURL falls short (no team accounts yet), we say so."],
  ["Does a URL shortener hurt SEO?", "Search engines follow redirects. Short links are mostly used where people share by hand (social posts, chats, print), not for your own site's internal links."],
  ["Why does CometURL use 302 redirects?", "So you can change where a link goes after you shared it, and so every visit is counted. Browsers cache 301 redirects, which would hide both."],
  ["How do I test a shortener's analytics?", "Make a link, open it yourself a few times, paste it in a chat app that shows a preview, and compare what the dashboard counts."],
  ["Can I try CometURL without signing up?", "Yes. Use the box at the top of this page. A free account adds analytics and editing."],
];

export default function BestUrlShortenerPage() {
  return (
    <LandingPage
      path={path}
      name="CometURL"
      description={description}
      hero={{
        badge: "Buyer's checklist",
        title: "How to choose",
        highlight: "the right URL shortener",
        subtitle: "Eight questions to ask any shortener before you trust it with your links, and our honest answers.",
      }}
      stepsTitle="How to compare URL shorteners"
      steps={STEPS}
      sections={[
        {
          heading: "The checklist, and how CometURL answers it",
          body: (
            <>
              <div className="overflow-x-auto rounded-2xl border border-white/10">
                <table className="w-full text-left text-sm">
                  <thead className="bg-white/5 text-zinc-200">
                    <tr>
                      <th scope="col" className="px-4 py-3">What to check</th>
                      <th scope="col" className="px-4 py-3">Why it matters</th>
                      <th scope="col" className="px-4 py-3">CometURL today</th>
                    </tr>
                  </thead>
                  <tbody>
                    {CHECKLIST.map(([question, why, answer]) => (
                      <tr key={question} className="border-t border-white/10 align-top">
                        <th scope="row" className="px-4 py-3 font-semibold text-zinc-100">{question}</th>
                        <td className="px-4 py-3">{why}</td>
                        <td className="px-4 py-3 text-zinc-200">{answer}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-sm text-zinc-400">
                Comparing services? Check each one&apos;s own pricing and privacy pages, as plans change over time. Most
                CometURL points above are explained on our <Link href="/features" className="text-orange-300 hover:underline">features</Link>{" "}
                and <Link href="/privacy" className="text-orange-300 hover:underline">privacy</Link> pages.
              </p>
            </>
          ),
        },
        {
          heading: "Red flags to watch for",
          body: (
            <ul className="flex flex-col gap-2">
              <li>• An ad or countdown page before the destination. Your visitors will blame you for it.</li>
              <li>• Click counts that jump the moment you paste a link in a chat: previews are being counted as people.</li>
              <li>• No way to report a harmful link, or no safety check at all.</li>
              <li>• Links that stop working when a free plan ends, with no warning about it in the terms.</li>
            </ul>
          ),
        },
      ]}
      faqTitle="Choosing a URL shortener"
      faq={FAQ}
    />
  );
}
