import Link from "next/link";
import LandingPage, { Bullets } from "@/components/LandingPage";
import { PLANS } from "@/lib/plans";
import { QR_MAX_SIZE } from "@/lib/qr";
import { pageMetadata } from "@/lib/site";

// /business-card-qr-code: for "business card qr code", "visiting card qr
// code". Honest on purpose: a CometURL QR code holds a short link
// (lib/qr.js qrUrlFor), not a vCard, so it opens a page and does not save a
// contact to the phone.
const path = "/business-card-qr-code";
const title = "Business & Visiting Card QR Code Generator · CometURL";
const description =
  "Add a QR code to your business or visiting card that opens your website, LinkedIn, portfolio or WhatsApp chat. Free, with your logo and colours.";

export const metadata = pageMetadata({ title, description, path });

const { pro, business } = PLANS;

const STEPS = [
  ["Choose what it opens", "Your website, LinkedIn profile, portfolio or a WhatsApp chat with you. Copy the full link."],
  ["Shorten it with your name", "Paste the link above, open \"Advanced options\" and pick a name like your-name. Log in first if you may want to change it later."],
  ["Match it to your card", `Pick your card's colours, add your logo, and download the largest size (${QR_MAX_SIZE} px) for printing. No card yet? Use the ready visiting card design under "Ready to print".`],
  ["Test before you print", "Ask the printer for a proof, scan it at the real size, then print your cards."],
];

const FAQ = [
  ["Will the QR code save my contact to the phone?", "No. It opens a web link; it is not a contact card (vCard). To let people message you in one tap, point it to a WhatsApp chat link."],
  ["Can I change where it goes after printing?", "Yes, if you made the short link while logged in. New job or new website? Edit the link in your dashboard; your printed cards keep working."],
  ["Can I use my LinkedIn short link?", "Use the full profile link (linkedin.com/in/…). CometURL doesn't accept links from other URL shorteners, such as lnkd.in."],
  ["Is it free? Is there a watermark?", "It is free, with no watermark. A free account adds scan counts and editing."],
  ["Can the link use my own domain?", `Yes, on ${pro.name} (up to ${pro.customDomains} domains) and ${business.name} (up to ${business.customDomains}). Your card can then show a link like go.yourbrand.com/your-name.`],
];

const link = "text-orange-300 hover:underline";

export default function BusinessCardQrCodePage() {
  return (
    <LandingPage
      path={path}
      name="CometURL Business Card QR Code"
      description={description}
      hero={{
        badge: "Free business card QR code",
        title: "A QR code for your card",
        highlight: "that opens your link",
        subtitle: "Paste your website, LinkedIn or WhatsApp link below and get a QR code in your card's colours, with your logo.",
      }}
      stepsTitle="How to add a QR code to your business card"
      steps={STEPS}
      sections={[
        {
          heading: "What to link from your card",
          body: (
            <Bullets
              items={[
                "Freelancers and designers: your portfolio or best work.",
                "Job seekers and consultants: your LinkedIn profile.",
                <span key="whatsapp">
                  Sales and small business: a WhatsApp chat with a ready message. <Link href="/whatsapp-link-kaise-banaye" className={link}>Make a WhatsApp link</Link>.
                </span>,
                <span key="review">
                  Shops and clinics: your Google review page. See the <Link href="/google-review-qr-code" className={link}>Google review QR code</Link> guide.
                </span>,
              ]}
            />
          ),
        },
        {
          heading: "What this QR code does, and what it doesn't",
          body: (
            <>
              <p>
                It opens a web link. It does not add your name and number to the phone&apos;s contacts. That is why the best
                links for a card are pages where people can reach you: your website, LinkedIn or a WhatsApp chat.
              </p>
              <p>
                Because the QR code opens a short link, you can change the page later (if you made it while logged in) and see
                how many people scanned your card. Pick a <Link href="/custom-url-shortener" className={link}>custom short name</Link>{" "}
                so the link printed under the code is easy to type too.
              </p>
            </>
          ),
        },
      ]}
      faqTitle="Business card QR code questions"
      faq={FAQ}
    />
  );
}
