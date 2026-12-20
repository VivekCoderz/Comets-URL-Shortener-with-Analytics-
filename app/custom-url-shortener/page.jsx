import LandingPage, { Bullets } from "@/components/LandingPage";

// /custom-url-shortener: for "custom url shortener", "custom short link",
// "custom alias". A practical guide to choosing a custom short name, with
// CometURL's real alias rules (lib/validators.js aliasSchema, lib/reserved.js).
const path = "/custom-url-shortener";
const title = "Custom URL Shortener: Choose Your Own Short Name · CometURL";
const description =
  "Make a custom short link like /your-event instead of random letters. Free, case-insensitive names, editable destinations and a QR code for every link.";

export const metadata = {
  title,
  description,
  alternates: { canonical: path },
  openGraph: { title, description, url: path },
  twitter: { title, description },
};

const STEPS = [
  ["Paste the long link", "Put the full address in the box at the top of this page."],
  ["Open Advanced options", "Type the name you want after the slash, for example diwali-sale."],
  ["Press Shorten", "If the name is free it is yours. If someone already has it, you'll see a message and can try another."],
  ["Share it anywhere", "Say it out loud, print it on a poster or put it in a bio. People can type it from memory."],
];

// The real rules from aliasSchema; keep in sync with lib/validators.js.
const RULES = [
  "3 to 30 characters long.",
  "Only letters a–z, digits 0–9 and dashes (-).",
  "Must start and end with a letter or digit, and can't contain two dashes in a row (--).",
  "Case-insensitive: /Diwali-Sale and /diwali-sale are the same link, so nobody lands on the wrong page by typing a capital.",
  "Some words are reserved for the site itself, such as /login, /pricing or /docs.",
  "One name, one link: first come, first served.",
];

const FAQ = [
  ["Is a custom short name free?", "Yes. Custom names are available to everyone, with or without an account, on every plan."],
  ["Can I change the short name later?", "No. The name is fixed once the link is made, because people may already have it. What you can change (with an account) is where it points."],
  ["Can I change where my custom link goes?", "Yes, if you made it while logged in. Edit the destination in the dashboard; the short link and its QR code stay the same."],
  ["Why was my name refused?", "It is either taken, reserved for a page of the site, or breaks a rule above (length, characters or dashes). The error message tells you which."],
  ["Can I use my own domain too?", "Yes, on Pro and Business: add a domain like go.yourbrand.com on the Domains page. On the free plan, custom names work on CometURL's domain."],
  ["Can I create custom links from code?", "Yes. The REST API accepts an alias field when you create a link. See the docs at /docs."],
];

export default function CustomUrlShortenerPage() {
  return (
    <LandingPage
      path={path}
      name="CometURL Custom URL Shortener"
      description={description}
      hero={{
        badge: "Custom URL shortener",
        title: "Short links with",
        highlight: "a name people remember",
        subtitle: "Choose the words after the slash, like /diwali-sale or /join-us. Open \"Advanced options\" below to try it.",
      }}
      stepsTitle="How to make a custom short link"
      steps={STEPS}
      sections={[
        {
          heading: "Rules for custom names",
          body: <Bullets items={RULES} />,
        },
        {
          heading: "Tips for a name that works",
          body: (
            <Bullets
              items={[
                "Keep it short and say it out loud: if you have to spell it, it is too long.",
                "Use dashes between words (/summer-camp), not run-together words that are hard to read.",
                "Avoid 0/o and 1/l look-alikes when the link will be printed or read on a poster.",
                "Add the year or month for repeating events (/fest-2026), so next year's link has a name too.",
                "Use a neutral name if the page may change, because you can change the destination but not the name.",
              ]}
            />
          ),
        },
        {
          heading: "What a custom link gives you after sharing",
          body: (
            <Bullets
              items={[
                "A QR code for the same link, with your colours and logo.",
                "With a free account: clicks by day, unique visitors, country, device and referrer.",
                "A password, a scheduled start time, an expiry date or a click limit, if you want them.",
              ]}
            />
          ),
        },
      ]}
      faqTitle="Custom short link questions"
      faq={FAQ}
    />
  );
}
