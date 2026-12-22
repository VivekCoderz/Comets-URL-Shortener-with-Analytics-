import Link from "next/link";
import LandingPage, { Bullets } from "@/components/LandingPage";
import { pageMetadata } from "@/lib/site";

// /qr-code-kaise-banaye: beginner guide for "qr code kaise banaye",
// "how to make a qr code free". The title uses the Hinglish (Roman) search
// phrase; the page text is English, like the rest of the site. The tool at
// the top is the same as on /qr-code-generator (paste → short link → QR).
const path = "/qr-code-kaise-banaye";
const title = "QR Code Kaise Banaye? Make a Free QR Code Online · CometURL";
const description =
  "QR code kaise banaye: paste any link, press Shorten and download your QR code with your colours and logo. Free, no app and no watermark. Step-by-step guide.";

export const metadata = pageMetadata({ title, description, path });

const STEPS = [
  ["Copy your link", "The website, YouTube video, Google Form, menu or map location you want people to open."],
  ["Paste it above and press Shorten", "Your short link is ready in a few seconds. No sign-up needed."],
  ["Design the QR code", "Below the short link, pick colours, add your logo (PNG or JPG) and choose a size from 128 to 1024 pixels."],
  ["Download and test it", "Choose PNG, SVG or JPG (SVG is best for printing) and press Download, then scan it with your own phone before you print or share it."],
];

const FAQ = [
  ["Mobile se QR code kaise banaye?", "Open this page in your phone's browser (for example Chrome), paste your link in the box at the top and press Shorten. You don't need to install an app."],
  ["Is it really free? Is there a watermark?", "Yes, it is free and there is no watermark. A free account adds scan counts and lets you change the link later."],
  ["Will my QR code stop working?", "The QR code opens your short link, so it keeps working as long as the link is active."],
  ["Can I change the link after printing the QR code?", "Yes, if you made the link while logged in. Edit where the short link points in your dashboard, and the printed QR code opens the new page."],
  ["Can I make a QR code for Wi-Fi or a contact card?", "No. CometURL QR codes open a web link. For a contact, link to your website, LinkedIn profile or a WhatsApp chat instead."],
];

const link = "text-orange-300 hover:underline";

export default function QrCodeKaiseBanayePage() {
  return (
    <LandingPage
      path={path}
      name="CometURL: Make a QR Code Free"
      description={description}
      hero={{
        badge: "Free · No app · No watermark",
        title: "QR code kaise banaye?",
        highlight: "Make one free, right here",
        subtitle: "Paste any link in the box below and press Shorten. Your QR code appears straight away, ready to download.",
      }}
      stepsTitle="How to make a QR code in 4 steps"
      steps={STEPS}
      sections={[
        {
          heading: "What can you put in a QR code?",
          body: (
            <>
              <p>Any web link. Some popular ones:</p>
              <Bullets
                items={[
                  "Your website, online shop or YouTube channel.",
                  "A Google Form for registrations or feedback.",
                  <span key="menu">
                    A restaurant or cafe menu: see the <Link href="/restaurant-menu-qr-code" className={link}>menu QR code guide</Link>.
                  </span>,
                  <span key="review">
                    Your Google review page: see the <Link href="/google-review-qr-code" className={link}>Google review QR code guide</Link>.
                  </span>,
                  <span key="card">
                    Your visiting card: see the <Link href="/business-card-qr-code" className={link}>business card QR code guide</Link>.
                  </span>,
                  <span key="whatsapp">
                    A WhatsApp chat with you: first <Link href="/whatsapp-link-kaise-banaye" className={link}>make a WhatsApp link</Link>.
                  </span>,
                ]}
              />
            </>
          ),
        },
        {
          heading: "Tips so your QR code always scans",
          body: (
            <Bullets
              items={[
                "Keep strong contrast: dark code on a light background works best. The designer warns you if the colours are too similar.",
                "Don't crop the plain border around the code. Phones need it to find the code.",
                "Your logo is kept small on purpose, so the code still scans with the middle covered.",
                "Print a test copy and scan it from the distance people will really stand at.",
              ]}
            />
          ),
        },
        {
          heading: "Why the QR code opens a short link",
          body: (
            <p>
              The QR code holds your short link, not the long one. A shorter link makes a simpler code that is easier to scan.
              With a free account you can also see how many times it was scanned and change where it goes without printing
              it again. See the <Link href="/qr-code-generator" className={link}>QR code generator</Link> page for more.
            </p>
          ),
        },
      ]}
      faqTitle="QR code questions"
      faq={FAQ}
    />
  );
}
