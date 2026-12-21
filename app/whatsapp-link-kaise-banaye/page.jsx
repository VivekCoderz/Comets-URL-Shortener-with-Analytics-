import Link from "next/link";
import LandingPage, { Bullets } from "@/components/LandingPage";
import WhatsAppLinkBuilder from "@/components/WhatsAppLinkBuilder";
import { pageMetadata } from "@/lib/site";

// /whatsapp-link-kaise-banaye: beginner guide for "whatsapp link kaise
// banaye", "how to make a whatsapp link". The title uses the Hinglish (Roman)
// search phrase; the page text is English. Same builder as
// /whatsapp-link-shortener (components/WhatsAppLinkBuilder.jsx); this page
// explains the wa.me link itself, step by step.
const path = "/whatsapp-link-kaise-banaye";
const title = "WhatsApp Link Kaise Banaye? Make a wa.me Link · CometURL";
const description =
  "WhatsApp link kaise banaye: make a wa.me chat link with your number and a ready message, then shorten it and turn it into a QR code. Free, step by step.";

export const metadata = pageMetadata({ title, description, path });

const STEPS = [
  ["Write your number in full", "Country code first, then your number: 91 and a 10-digit mobile number in India. The builder below removes spaces, + and a leading 0."],
  ["Add a ready message (optional)", "Text like \"Hi, I want to know the price\" is typed for the customer, so they only press send."],
  ["Copy and test it", "Copy the link and open it on your phone. It should open a chat with your number."],
  ["Shorten it and make a QR code", "Press \"Shorten it\" to put the link in the box at the top, then press Shorten. You get a short link and a QR code."],
];

const FAQ = [
  ["Mobile se WhatsApp link kaise banaye?", "Open this page in your phone's browser, fill in the builder above and copy the link. You don't need any app other than WhatsApp."],
  ["Do I need WhatsApp Business to make a link?", "No. wa.me links work for normal WhatsApp and WhatsApp Business numbers."],
  ["Why does my link open the wrong number?", "Usually the country code is missing, or there is an extra 0 or + in the number. The builder above fixes these for you."],
  ["Can the message be in Hindi or have emojis?", "Yes. The builder encodes the message so any language and emojis fit in the link. A long message makes a long link, which is one more reason to shorten it."],
  ["Can I change the number or message later?", "Yes, if you shortened the link while logged in. Edit where the short link points, and everyone who has it gets the new chat."],
];

const link = "text-orange-300 hover:underline";

export default function WhatsAppLinkKaiseBanayePage() {
  return (
    <LandingPage
      path={path}
      name="CometURL: Make a WhatsApp Link"
      description={description}
      hero={{
        badge: "Free WhatsApp link guide",
        title: "WhatsApp link kaise banaye?",
        highlight: "Ready in one minute",
        subtitle: "Make a chat link with the builder below, then shorten it here and get a QR code for it.",
      }}
      tool={<WhatsAppLinkBuilder />}
      stepsTitle="How to make a WhatsApp link"
      steps={STEPS}
      sections={[
        {
          heading: "How a WhatsApp link is built",
          body: (
            <>
              <p>
                A WhatsApp chat link is <code className="text-orange-200">https://wa.me/</code> followed by your full number
                in digits only: no +, no spaces and no leading 0. For example:
              </p>
              <p className="font-mono text-sm break-all text-orange-200">https://wa.me/919876543210</p>
              <p>
                To add a ready message, put <code className="text-orange-200">?text=</code> and the message after the number.
                Spaces and symbols are written as codes, so it gets long:
              </p>
              <p className="font-mono text-sm break-all text-orange-200">https://wa.me/919876543210?text=Hi%2C%20I%20want%20to%20order</p>
              <p>The builder above does all of this for you.</p>
            </>
          ),
        },
        {
          heading: "Where to use your WhatsApp link",
          body: (
            <Bullets
              items={[
                <span key="instagram">
                  In your Instagram bio, as a short link: see <Link href="/instagram-bio-link" className={link}>Instagram bio link</Link>.
                </span>,
                <span key="card">
                  As a QR code on your visiting card: see <Link href="/business-card-qr-code" className={link}>business card QR code</Link>.
                </span>,
                "On posters, the shop counter and packaging, as a QR code people can scan.",
                "In your email signature, invoices and Facebook page.",
              ]}
            />
          ),
        },
        {
          heading: "Why shorten it?",
          body: (
            <p>
              A short link looks clean and fits anywhere. With a free account you also see clicks by day, country and device,
              and you can change the number or message later without changing the link. More ideas are on the{" "}
              <Link href="/whatsapp-link-shortener" className={link}>WhatsApp link shortener</Link> page.
            </p>
          ),
        },
      ]}
      faqTitle="WhatsApp link questions"
      faq={FAQ}
    />
  );
}
