import Link from "next/link";
import LandingPage, { Bullets } from "@/components/LandingPage";
import { pageMetadata } from "@/lib/site";

// /google-review-qr-code: for "google review qr code", "qr code for google
// reviews". The Google steps follow Google's own help page "create a Google
// link or QR code to request reviews" (support.google.com/business/answer/16816815,
// checked 21 December 2026). Honest that Google also gives a plain QR code.
const path = "/google-review-qr-code";
const title = "Google Review QR Code Generator with Your Logo · CometURL";
const description =
  "Make a QR code that opens your Google review form. Copy your review link from Google Business Profile, add your logo, print it and count the scans. Free.";

export const metadata = pageMetadata({ title, description, path });

const STEPS = [
  ["Copy your review link", "On a computer, open your Google Business Profile, click \"Read reviews\", then \"Get more reviews\", and press \"Copy\"."],
  ["Shorten it here", "Paste the link in the box above and press Shorten. In \"Advanced options\" you can pick a name like review-yourshop."],
  ["Pick the ready design", "Add your logo and colours, then type your shop's name under \"Ready to print\" and download the PDF. Or download only the QR code."],
  ["Print it and track scans", "Put it on the counter, the bill folder or the takeaway bag. With a free account you see how many times it was scanned."],
];

const FAQ = [
  ["Is the Google review QR code free?", "Yes. Making and downloading the QR code is free, with no watermark. Scan counts need a free account."],
  ["Google already gives me a QR code. Why use this one?", "Google's QR code works fine. A CometURL QR code adds your logo and colours, counts scans, and, if you made it while logged in, can point somewhere else later without reprinting."],
  ["Can I see how many reviews I got from the QR code?", "No. CometURL counts how many times the QR code was scanned, not whether someone posted a review. Check your new reviews in your Business Profile."],
  ["Can I offer a discount for a review?", "No. Google's rules don't allow offering free or discounted goods or services in exchange for reviews. Just ask customers politely."],
  ["What if my review link changes?", "If you made the short link while logged in, edit where it points in your dashboard. The printed QR code keeps working."],
];

const link = "text-orange-300 hover:underline";

export default function GoogleReviewQrCodePage() {
  return (
    <LandingPage
      path={path}
      name="CometURL Google Review QR Code"
      description={description}
      hero={{
        badge: "Free Google review QR code",
        title: "A QR code for",
        highlight: "your Google reviews",
        subtitle: "Paste your Google review link below, add your logo to the QR code and print it where customers can scan it.",
      }}
      stepsTitle="How to make a Google review QR code"
      steps={STEPS}
      sections={[
        {
          heading: "Where to put your review QR code",
          body: (
            <Bullets
              items={[
                "On the billing counter, with a line like \"Happy with us? Scan to review us on Google\".",
                "On table tents, the bill folder or the menu card.",
                "On receipts, takeaway bags and delivery boxes.",
                "In thank-you emails and WhatsApp messages, as the short link itself.",
              ]}
            />
          ),
        },
        {
          heading: "Tips for more reviews",
          body: (
            <Bullets
              items={[
                "Ask at the right moment: when the customer is paying or has just said thank you.",
                "Keep the QR code big and close to where people stand, and test-scan the printed copy.",
                "Ask every customer the same way, and never offer rewards for reviews.",
                "Reply to the reviews you get, so new customers see that you read them.",
              ]}
            />
          ),
        },
        {
          heading: "Make more QR codes for your shop",
          body: (
            <p>
              The same steps work for a <Link href="/restaurant-menu-qr-code" className={link}>menu QR code</Link>, a{" "}
              <Link href="/business-card-qr-code" className={link}>visiting card QR code</Link> or a{" "}
              <Link href="/whatsapp-link-shortener" className={link}>WhatsApp chat link</Link>. For any other link, use the{" "}
              <Link href="/qr-code-generator" className={link}>QR code generator</Link>.
            </p>
          ),
        },
      ]}
      faqTitle="Google review QR code questions"
      faq={FAQ}
    />
  );
}
