import Link from "next/link";
import LandingPage, { Bullets } from "@/components/LandingPage";
import { pageMetadata } from "@/lib/site";

// /restaurant-menu-qr-code: for "menu qr code", "restaurant menu qr code".
// The main point is editing: a logged-in owner can change where a short link
// points on every plan (PATCH /api/links/[id], "unlimited destination edits"
// in lib/plans.js), so the printed QR code never has to change. Links made
// without an account can't be edited, so the page says to log in first.
const path = "/restaurant-menu-qr-code";
const title = "Restaurant Menu QR Code: Free, Update Anytime · CometURL";
const description =
  "Make a free QR code for your restaurant or cafe menu. Put the menu online, add your logo, and change the menu later without reprinting the QR code.";

export const metadata = pageMetadata({ title, description, path });

const STEPS = [
  ["Put your menu online", "Upload the menu PDF or photo to Google Drive and share it with \"Anyone with the link\", or use your website's menu page. Copy the link."],
  ["Log in and shorten it", "Use a free account, so you can change the link later. Paste the menu link above and pick a name like cafe-menu."],
  ["Pick the ready menu design", "Add your logo and colours, then type your restaurant's name under \"Ready to print\" and download the PDF. Or download only the QR code."],
  ["Print it on every table", "Table tents, the counter, the door and takeaway bags. Then check the scans in your dashboard."],
];

const FAQ = [
  ["Is a menu QR code free?", "Yes. The short link, the QR code and editing the link later are free. Editing and scan counts need a free account."],
  ["Do customers need an app to scan it?", "Most phone cameras read QR codes directly. If a phone doesn't, Google Lens or a QR scanner app works."],
  ["Can I use one QR code for all tables?", "Yes. If you have more than one branch, make a separate short link for each, so you can compare their scans."],
  ["Will the QR code stop working?", "It keeps working as long as the short link is active. If you change your menu, edit the link instead of making a new QR code."],
  ["My menu link is from another link shortener. Can I use it?", "No. CometURL doesn't accept links to other URL shorteners, because chains of short links hide where they go. Paste the original menu link."],
];

const link = "text-orange-300 hover:underline";

export default function RestaurantMenuQrCodePage() {
  return (
    <LandingPage
      path={path}
      name="CometURL Menu QR Code"
      description={description}
      hero={{
        badge: "Free menu QR code",
        title: "A menu QR code",
        highlight: "you never reprint",
        subtitle: "Paste your menu link below and get a QR code with your logo. When prices change, update the link, not the QR code.",
      }}
      stepsTitle="How to make a menu QR code"
      steps={STEPS}
      sections={[
        {
          heading: "Change the menu without reprinting",
          body: (
            <>
              <p>
                The QR code opens your short link, and the short link opens your menu. When the menu changes, upload the new
                file, copy its link, and edit where your short link points in the dashboard. The same printed QR code now
                opens the new menu.
              </p>
              <p>
                This works for links made while logged in, on every plan including Free. Links made without an account can&apos;t
                be edited later.
              </p>
            </>
          ),
        },
        {
          heading: "Tips for a menu QR code that works",
          body: (
            <Bullets
              items={[
                "Test-scan a printed copy from a chair before you print for every table.",
                "Keep a dark code on a light background. The designer warns you if the colours are too similar.",
                "Don't crop the plain border around the code: phones need it to find the code.",
                "Keep the menu file small, so it opens quickly on mobile data.",
                "Write a short line next to it, like \"Scan for menu\".",
              ]}
            />
          ),
        },
        {
          heading: "More QR codes for your restaurant",
          body: (
            <p>
              Ask happy guests for reviews with a <Link href="/google-review-qr-code" className={link}>Google review QR code</Link>,
              take orders on chat with a <Link href="/whatsapp-link-shortener" className={link}>WhatsApp link</Link>, or make
              a QR code for any other link with the <Link href="/qr-code-generator" className={link}>QR code generator</Link>.
            </p>
          ),
        },
      ]}
      faqTitle="Menu QR code questions"
      faq={FAQ}
    />
  );
}
