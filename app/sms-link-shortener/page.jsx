import Link from "next/link";
import LandingPage, { Bullets } from "@/components/LandingPage";
import { PLANS } from "@/lib/plans";
import { pageMetadata } from "@/lib/site";

// /sms-link-shortener: for Indian businesses that send SMS with links
// ("sms link shortener", "trai url whitelisting", "dlt url shortener").
// Careful wording on purpose: CometURL is not "TRAI approved". The business
// registers its own domain or URLs on DLT through its SMS provider, and the
// rules change, so the page tells readers to check them with that provider.
// The rule facts come from the SMS providers' guides listed in SOURCES
// (checked 21 December 2026). Plan numbers are read from lib/plans.js.
const path = "/sms-link-shortener";
const title = "SMS Link Shortener: TRAI DLT URL Rules Explained · CometURL";
const description =
  "Sending SMS with links in India? Learn TRAI's URL whitelisting rule for DLT and why a short link on your own domain helps. Simple guide for businesses.";

export const metadata = pageMetadata({ title, description, path });

const { pro, business } = PLANS;

const STEPS = [
  ["Add your own short domain", `On ${pro.name} or ${business.name}, add a domain like go.yourbrand.com on the Domains page, add the DNS records shown there, and press "Check again" until it says Active.`],
  ["Make short links on it", "When you create a link in the dashboard, pick your domain. The link looks like go.yourbrand.com/diwali-sale."],
  ["Register it on DLT", "Your business registers (whitelists) the domain or the short links on the DLT portal, through your SMS provider and in the format it asks for."],
  ["Send and track", "Use the registered links in your SMS templates, then see clicks by day, country and device in your dashboard."],
];

// Verified pages that explain the rule (checked 21 December 2026).
const SOURCES = [
  ["MSG91: CTA whitelisting FAQs", "https://msg91.com/en/help/dlt-registration-in-india/cta-whitelisting-faqs"],
  ["WebEngage: SMS CTA whitelisting guidelines (TRAI mandate)", "https://docs.webengage.com/docs/sms-cta-whitelisting-guidelines-trai-mandate"],
  ["MoEngage: TRAI guidelines from October 1, 2024", "https://www.moengage.com/docs/user-guide/campaigns-and-channels/sms-mms-and-rcs/compliance-and-deliverability/trai-guidelines-with-effect-from-october-1-2024.md"],
];

const FAQ = [
  ["Is CometURL TRAI approved?", "No. Whether an SMS with a link is delivered depends on your DLT registration and the operators, not on the shortener. CometURL gives you short links on your own domain that you can register."],
  ["Do you register my domain on DLT for me?", "No. Your business registers its own domain or links on the DLT portal, usually through your SMS provider. CometURL does not send SMS either."],
  ["What exactly do I register on the DLT portal?", "Ask your SMS provider: formats differ. Some register the domain with your sender ID (header) after it, and some register each fixed link. CometURL short names can't contain a slash, so the domain/HEADER/code format is not available."],
  ["Can I use CometURL's own domain in SMS?", "We don't suggest it for commercial SMS in India. It is shared by many users, and the rule asks that a short link clearly belongs to the sender. Use your own domain instead."],
  ["Which plans have custom domains?", `${pro.name} (up to ${pro.customDomains} domains) and ${business.name} (up to ${business.customDomains}). The free plan uses CometURL's domain.`],
  ["Can I see which phone number clicked?", "No. CometURL counts clicks, unique visitors, countries and devices, and does not store IP addresses. It does not know who received your SMS."],
];

const link = "text-orange-300 hover:underline";

export default function SmsLinkShortenerPage() {
  return (
    <LandingPage
      path={path}
      name="CometURL SMS Link Shortener"
      description={description}
      hero={{
        badge: "Short links for SMS in India",
        title: "SMS links on",
        highlight: "your own short domain",
        subtitle: "In India, links in business SMS must be registered on DLT. A short link on your own domain is one you can register.",
        // Not the default "No sign-up needed": custom domains need an account.
        guestNote: ` Your own domain needs ${pro.name} or ${business.name}.`,
      }}
      stepsTitle="How to use your own short links in SMS"
      steps={STEPS}
      sections={[
        {
          heading: "TRAI's URL rule in short",
          body: (
            <>
              <Bullets
                items={[
                  "Since 1 October 2024, commercial SMS in India with a link (URL, APK or OTT link) that the sender has not whitelisted on the DLT portal is rejected by the operators.",
                  "Short links are allowed only when the short link clearly belongs to the sender. A shortener's domain has to be registered too, like any other link.",
                  "SMS providers usually register the part of the link that stays the same (your domain, often with your sender ID after it), so the end of the link can change.",
                  "Some operator portals take 24 to 48 hours to approve a link, so register it before your campaign day.",
                ]}
              />
              <p className="text-sm text-zinc-400">
                This is a short summary, not legal advice. TRAI has issued more directions since 2024 and providers&apos; formats
                differ, so check the latest rules with your SMS provider or operator before you send.
              </p>
            </>
          ),
        },
        {
          heading: "Why a shared short domain is a problem",
          body: (
            <Bullets
              items={[
                "A public shortener's domain is used by thousands of senders, so it can't show that a link belongs to your business.",
                "If spammers misuse a shared domain, filters can start blocking it, and every sender on it is hit.",
                "Your own domain (go.yourbrand.com) is yours alone: you register it once and people can see the link is from you.",
              ]}
            />
          ),
        },
        {
          heading: "What CometURL does, and what it doesn't",
          body: (
            <>
              <Bullets
                items={[
                  `Your own short domain: up to ${pro.customDomains} on ${pro.name} and ${business.customDomains} on ${business.name}.`,
                  "Fixed short links with your own name and no \"?\" in them, like go.yourbrand.com/offer.",
                  `Click counts by day, country and device for every link, and a CSV export on ${pro.name} and ${business.name}.`,
                  "A REST API, so your own software can create links.",
                  "It does not send SMS, and it does not register anything on DLT for you.",
                ]}
              />
              <p>
                Compare plans on the <Link href="/pricing" className={link}>pricing page</Link>, read about{" "}
                <Link href="/custom-url-shortener" className={link}>custom short names</Link>, or tag your SMS links with
                utm_source=sms using the <Link href="/utm-link-builder" className={link}>UTM link builder</Link>.
              </p>
            </>
          ),
        },
        {
          heading: "Sources (checked 21 December 2026)",
          body: (
            <ul className="flex flex-col gap-2 text-sm">
              {SOURCES.map(([name, href]) => (
                <li key={href}>
                  <a href={href} target="_blank" rel="noopener noreferrer" className="text-orange-300 underline hover:text-orange-200">
                    {name}
                  </a>
                </li>
              ))}
            </ul>
          ),
        },
      ]}
      faqTitle="SMS link questions"
      faq={FAQ}
    />
  );
}
