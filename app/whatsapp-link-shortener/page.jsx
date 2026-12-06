import LandingPage, { Bullets } from "@/components/LandingPage";
import WhatsAppLinkBuilder from "@/components/WhatsAppLinkBuilder";

// /whatsapp-link-shortener: for people searching "whatsapp link shortener",
// "wa.me link generator" or "whatsapp chat link".
const path = "/whatsapp-link-shortener";
const title = "Free WhatsApp Link Generator & Shortener (wa.me) · CometURL";
const description =
  "Create a WhatsApp click-to-chat link with a ready message, shorten it, make a QR code and see how many people clicked. Free, no app needed.";

export const metadata = {
  title,
  description,
  alternates: { canonical: path },
  openGraph: { title, description, url: path },
  twitter: { title, description },
};

const STEPS = [
  ["Enter your number", "Type your WhatsApp number with the country code (+91 for India). No need for spaces or a leading 0."],
  ["Add a message", "Optional: the text people will see already typed, like \"Hi, I want to order…\"."],
  ["Shorten the link", "Press \"Shorten it\" to turn the long wa.me link into a short one, with your own name if you like."],
  ["Share and track", "Put it in your Instagram bio, ads, visiting card or as a QR code, and see the clicks by day, city and device."],
];

const FAQ = [
  ["What is a wa.me link?", "It is WhatsApp's official click-to-chat link. Opening it starts a chat with your number, without the other person saving your contact first."],
  ["Is this WhatsApp link generator free?", "Yes. Making the link, shortening it and the QR code are free. A free account adds click analytics and lets you edit the link later."],
  ["Does it work with WhatsApp Business?", "Yes. wa.me links work for normal WhatsApp and WhatsApp Business numbers, on phones and on WhatsApp Web."],
  ["Can I change the message later without changing the link?", "Yes, if you are logged in: edit where the short link points, and every place you already shared it uses the new message."],
  ["Do you see my phone number or chats?", "Your chats never touch our site. The number is only inside the link you create, like any link you shorten."],
];

export default function WhatsAppLinkShortenerPage() {
  return (
    <LandingPage
      path={path}
      name="CometURL WhatsApp Link Generator"
      description={description}
      hero={{
        badge: "Free WhatsApp link generator",
        title: "Short WhatsApp links",
        highlight: "people actually click",
        subtitle: "Make a wa.me chat link with a ready message below, shorten it here and track every click.",
      }}
      tool={<WhatsAppLinkBuilder />}
      stepsTitle="How to make a WhatsApp link"
      steps={STEPS}
      sections={[
        {
          heading: "Why shorten a WhatsApp link?",
          body: (
            <Bullets
              items={[
                "A wa.me link with a message is long and full of %20 codes. A short link looks clean in a bio, an SMS or on print.",
                "You see how many people clicked, from which city and device, so you know which post or ad brought the chats.",
                "Change the number or the message later without reprinting your posters or QR codes.",
                "Turn it into a QR code for your shop counter, menu or visiting card.",
              ]}
            />
          ),
        },
        {
          heading: "Ideas for your WhatsApp link",
          body: (
            <Bullets
              items={[
                "Small business: \"Hi, I want to place an order\" on Instagram and Facebook.",
                "Coaching and tuition: \"I want details about the new batch\" on posters.",
                "Events: a registration chat link on the event QR code.",
                "Support: a \"Chat with us\" link in emails and invoices.",
              ]}
            />
          ),
        },
      ]}
      faqTitle="WhatsApp link questions"
      faq={FAQ}
    />
  );
}
