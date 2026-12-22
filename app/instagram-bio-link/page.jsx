import LandingPage, { Bullets } from "@/components/LandingPage";
import { pageMetadata } from "@/lib/site";

// /instagram-bio-link: for "instagram bio link", "link in bio shortener",
// "short link for instagram".
const path = "/instagram-bio-link";
const title = "Free Instagram Bio Link with Click Tracking · CometURL";
const description =
  "Make a short, clean link for your Instagram bio, stories and posts. Choose your own name, see how many followers clicked, and change it anytime.";

export const metadata = pageMetadata({ title, description, path });

const STEPS = [
  ["Paste your link", "Your shop, YouTube video, form, WhatsApp chat or website: paste it in the box above."],
  ["Pick a name", "Open \"Advanced options\" and choose a custom name, like your brand, so the link is easy to read."],
  ["Add it to your bio", "Instagram → Edit profile → Links → Add external link, and paste your short link."],
  ["Watch the clicks", "Log in to see clicks by day, country and device, and change where the link goes for each new post."],
];

const FAQ = [
  ["Why can't I put more links in my Instagram bio?", "Instagram allows a few links in the bio, and long ones get cut. A short link you can point anywhere solves both: change its destination whenever you post something new."],
  ["Will Instagram block a short link?", "Instagram blocks links it thinks are spam. CometURL checks the website behind every link with Cloudflare's malware and phishing filter and refuses links to other shorteners, which keeps links clean. Never shorten anything misleading."],
  ["Can I see how many people clicked from Instagram?", "Yes. Your dashboard shows clicks per day, unique visitors, country, device and where the click came from, without storing anyone's IP address."],
  ["Can I use the same link in stories and posts?", "Yes. To compare them, add UTM tags (utm_source=instagram&utm_medium=story) with the UTM builder in the link form."],
  ["Is it free?", "Yes, short links, custom names and click analytics are free."],
];

export default function InstagramBioLinkPage() {
  return (
    <LandingPage
      path={path}
      name="CometURL Instagram Bio Link"
      description={description}
      hero={{
        badge: "Free link for your Instagram bio",
        title: "One clean link in bio,",
        highlight: "and you see every click",
        subtitle: "Shorten any link for your Instagram bio and stories, pick your own name, and change where it goes anytime.",
      }}
      stepsTitle="How to add a short link to your Instagram bio"
      steps={STEPS}
      sections={[
        {
          heading: "What makes a good bio link",
          body: (
            <Bullets
              items={[
                "Short and readable: people trust cometurl.vercel.app/yourbrand more than a long code.",
                "Editable: point it to your newest reel, product or form without touching your bio.",
                "Trackable: know which posts and stories actually bring visitors.",
                "Safety: destinations are checked with Cloudflare's malware and phishing filter, and visitors can report a bad link.",
              ]}
            />
          ),
        },
        {
          heading: "Tips for more bio link clicks",
          body: (
            <Bullets
              items={[
                "Say what's behind the link in your bio: \"👇 Shop the new collection\" works better than just a link.",
                "Mention it in stories with the link sticker and in reel captions: \"link in bio\".",
                "Check your insights weekly and post at the hour your link gets the most clicks.",
                "Use the QR code version on printed bags, flyers and stalls.",
              ]}
            />
          ),
        },
      ]}
      faqTitle="Instagram bio link questions"
      faq={FAQ}
    />
  );
}
