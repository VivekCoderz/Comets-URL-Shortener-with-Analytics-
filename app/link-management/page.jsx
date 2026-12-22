import LandingPage, { Bullets } from "@/components/LandingPage";

// /link-management: for "link management", "manage short links".
// Describes the dashboard as it is today (components/LinkTable.jsx, the link
// detail page, Link Guardian, activity log). Teams and bulk tools are not
// built, so the page does not mention them as features. Expiry date and
// click limit have no dashboard controls yet (only the API sets them), so
// the page names them only as API fields.
const path = "/link-management";
const title = "Link Management: Edit, Route & Protect Links · CometURL";
const description =
  "Manage all your short links in one dashboard: search, edit destinations, add passwords, route by device or country, and watch link safety.";

export const metadata = {
  title,
  description,
  alternates: { canonical: path },
  openGraph: { title, description, url: path },
  twitter: { title, description },
};

const STEPS = [
  ["Sign up free", "Links you make while logged in are saved to your account, with their QR codes and analytics."],
  ["Give links titles", "Add a title like \"Diwali poster\" so you can find each link later; search looks at codes, titles and destinations."],
  ["Set rules where needed", "A password, a scheduled start time or a fallback page, per link."],
  ["Review regularly", "Check clicks, Link Guardian warnings and abuse reports, and fix or delete links you no longer need."],
];

// What the dashboard does today, grouped by job.
const GROUPS = [
  {
    heading: "Find and organise",
    items: [
      "One list of all your links, newest first, with clicks and creation date.",
      "Search by short name, title or destination, and jump to any link from the search palette.",
      "A warning when you shorten a URL you already shortened, so you can reuse the old link.",
    ],
  },
  {
    heading: "Change links without breaking them",
    items: [
      "Edit the destination or title; the short link and its QR code stay the same.",
      "Add, change or remove a password.",
      "Delete links you no longer want.",
    ],
  },
  {
    heading: "Control who gets where",
    items: [
      "Device, OS and country rules: one link, the right page for each visitor.",
      "A/B split between up to 4 pages, a scheduled start time and a fallback page.",
      "Expiry date and click limit through the REST API (expiresAt, maxClicks); the dashboard has no controls for them yet.",
    ],
  },
  {
    heading: "Keep links safe",
    items: [
      "Malware and phishing check when a link is made, and again every week while people use it.",
      "Link Guardian: a risk score with plain reasons for each of your links, and abuse reports from visitors.",
      "An activity log of logins and changes on your account.",
    ],
  },
];

const FAQ = [
  ["Can I change where a short link goes after sharing it?", "Yes. Edit the destination in the dashboard; everyone who opens the same short link or scans the same QR code goes to the new page."],
  ["Can I manage links from my own code?", "Yes. The REST API can create links, list and search them, and read one link and its analytics, with scoped API keys. See /docs."],
  ["Can my team share one dashboard?", "Not yet. Each account belongs to one person; team workspaces are not available."],
  ["Does every link get a QR code?", "Yes. Open a link in the dashboard to design its QR code with your colours and logo and download it. Scans are counted apart from clicks."],
  ["Can I make a link expire?", "Yes, through the REST API: send expiresAt (a date) or maxClicks (a click limit) when you create or update a link; the dashboard has no expiry controls yet. After that, visitors see a \"link expired\" page, or the fallback page you set in the link's routing."],
];

export default function LinkManagementPage() {
  return (
    <LandingPage
      path={path}
      name="CometURL Link Management"
      description={description}
      hero={{
        badge: "Link management",
        title: "All your short links,",
        highlight: "under control",
        subtitle: "Edit destinations, set rules, route visitors and keep an eye on safety, from one dashboard. Start by making a link here.",
      }}
      stepsTitle="How to keep your links organised"
      steps={STEPS}
      sections={[
        {
          heading: "What you can do in the dashboard",
          body: (
            <div className="grid gap-4 sm:grid-cols-2">
              {GROUPS.map(({ heading, items }) => (
                <div key={heading} className="rounded-2xl border border-white/10 bg-white/5 p-5">
                  <h3 className="font-semibold text-zinc-100">{heading}</h3>
                  <ul className="mt-2 flex flex-col gap-1.5 text-sm">
                    {items.map((item) => (
                      <li key={item}>• {item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ),
        },
        {
          heading: "A simple routine for many links",
          body: (
            <Bullets
              items={[
                "Name links by campaign and channel (/fest-insta, /fest-poster) so the list tells you what each one is.",
                "Edit or delete links for one-off events once they are over, so old offers don't stay open forever.",
                "Set a fallback page in a link's routing so visitors never hit a dead end.",
                "Check Link Guardian after adding new destinations, especially links you got from someone else.",
              ]}
            />
          ),
        },
      ]}
      faqTitle="Link management questions"
      faq={FAQ}
    />
  );
}
