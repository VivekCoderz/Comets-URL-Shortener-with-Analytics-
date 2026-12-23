import LandingPage, { Bullets } from "@/components/LandingPage";
import { pageMetadata } from "@/lib/site";

// /qr-code-generator: landing page for people searching "free QR code
// generator". Same working tool as the home page (paste a link → short link
// + QR code with your colours and logo), with QR-specific help below.
const path = "/qr-code-generator";
const title = "Free QR Code Generator with Logo & Scan Tracking · CometURL";
const description =
  "Make a free QR code for any link in seconds. Add your colours and logo, download a PNG, SVG or JPG, and see how many people scanned it.";

export const metadata = pageMetadata({ title, description, path });

const STEPS = [
  ["Paste your link", "Put the web address you want people to open in the box above and press Shorten."],
  ["Design the QR code", "Pick colours, add your logo and choose a size from 128 to 1024 pixels."],
  ["Download and print", "Download a PNG or JPG for screens, or an SVG that stays sharp on posters of any size. Ready designs for a menu, Google review, Instagram and visiting card download as a print PDF."],
  ["Track the scans", "Sign up free to see scans by day, country and device, separate from normal clicks."],
];

const QR_FAQ = [
  [
    "Is the QR code generator free?",
    "Yes. Making and downloading QR codes is free, with no watermark. An account (also free) adds scan analytics.",
  ],
  [
    "Will my QR code stop working?",
    "The QR code opens your short link, so it keeps working as long as the link is active. If you log in, you can even change where it points without reprinting.",
  ],
  [
    "Can I count how many people scanned it?",
    "Yes. Scans are counted separately from normal clicks, without storing anyone's IP address.",
  ],
  [
    "Which file type should I download for printing?",
    "SVG. It has no pixels, so it stays sharp from a visiting card to a banner. For WhatsApp, slides or a website, PNG is fine; use JPG when an app does not accept PNG.",
  ],
  [
    "Can I add my logo?",
    "Yes. Upload a PNG or JPG logo; it is placed in the middle and the code uses strong error correction so it still scans.",
  ],
];

export default function QrCodeGeneratorPage() {
  return (
    <LandingPage
      path={path}
      name="CometURL QR Code Generator"
      description={description}
      hero={{
        badge: "Free QR code generator · No watermark",
        title: "QR codes with your logo,",
        highlight: "and real scan counts",
        subtitle: "Paste a link, design the QR code with your colours and logo, and download it in seconds.",
      }}
      stepsTitle="How to make a QR code"
      steps={STEPS}
      sections={[
        {
          heading: "Why a short link inside your QR code?",
          body: (
            <Bullets
              items={[
                "A shorter link makes a simpler QR code that scans faster from further away.",
                "You can change the destination later without printing the QR code again.",
                "You see scans by day, country and device, and they don't mix with normal clicks.",
                "The website behind every link is checked with Cloudflare's malware and phishing filter, which helps keep your printed code from leading to a trap.",
              ]}
            />
          ),
        },
      ]}
      faqTitle="QR code questions"
      faq={QR_FAQ}
    />
  );
}
