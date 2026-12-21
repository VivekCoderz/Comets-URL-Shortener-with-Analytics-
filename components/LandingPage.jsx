import Link from "next/link";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import HomeClient from "@/components/home/HomeClient";
import { Footer } from "@/components/home/LandingSections";
import { appJsonLd } from "@/lib/site";

// One layout for the search landing pages (/qr-code-generator, /whatsapp-link-shortener,
// /instagram-bio-link, /bitly-alternative, /link-chhota-kaise-kare, /bulk-url-shortener
// and the other tool / comparison pages listed in lib/site.js PUBLIC_PAGES).
// Each page is the same working shortener at the top (HomeClient), then:
//   tool      optional extra tool (e.g. the WhatsApp link builder)
//   steps     [[title, text], …]       → "How to" list
//   sections  [{ heading, body }]      → body is JSX
//   faq       [[question, answer], …]  → FAQ list
// and links to the other tools, so people (and Google) can find them all.
//   lang      "hi" for Hindi text, so screen readers and Google read it right
//   breadcrumb optional short name for the "Home / …" trail (default: the
//             page's label in LANDING_LINKS, else name)
// Structured data: only the app (WebApplication) and the breadcrumb trail.
// No FAQPage / HowTo data: Google no longer shows those rich results.

export const LANDING_LINKS = [
  ["URL shortener", "/"],
  ["QR code generator", "/qr-code-generator"],
  ["QR code kaise banaye", "/qr-code-kaise-banaye"],
  ["Google review QR code", "/google-review-qr-code"],
  ["Restaurant menu QR code", "/restaurant-menu-qr-code"],
  ["Business card QR code", "/business-card-qr-code"],
  ["UTM link builder", "/utm-link-builder"],
  ["Custom URL shortener", "/custom-url-shortener"],
  ["WhatsApp link shortener", "/whatsapp-link-shortener"],
  ["WhatsApp link kaise banaye", "/whatsapp-link-kaise-banaye"],
  ["SMS link shortener", "/sms-link-shortener"],
  ["Instagram bio link", "/instagram-bio-link"],
  ["Bitly alternative", "/bitly-alternative"],
  ["Bulk URL shortener", "/bulk-url-shortener"],
  ["Link chhota kaise kare", "/link-chhota-kaise-kare"],
];

const card = "rounded-2xl border border-white/10 bg-white/5 p-5";

export default function LandingPage({ path, name, description, hero, tool = null, steps, stepsTitle, sections = [], faq, faqTitle, lang, breadcrumb }) {
  const crumbName = breadcrumb ?? LANDING_LINKS.find(([, href]) => href === path)?.[0] ?? name;
  const crumbs = [
    { name: "Home", path: "/" },
    { name: crumbName, path },
  ];

  return (
    <>
      <JsonLd data={appJsonLd({ name, description, path })} />
      <HomeClient hero={hero} source="landing" breadcrumbs={<Breadcrumbs items={crumbs} />}>
        <article lang={lang} className="relative mx-auto flex w-full max-w-4xl flex-col gap-14 px-4 pb-24 sm:px-8">
          {tool}

          <section aria-labelledby="lp-steps">
            <h2 id="lp-steps" className="text-2xl font-bold sm:text-3xl">
              {stepsTitle}
            </h2>
            <ol className="mt-6 grid gap-4 sm:grid-cols-2">
              {steps.map(([step, text], index) => (
                <li key={step} className={card}>
                  <p className="text-sm font-semibold text-orange-300">
                    {lang === "hi" ? "स्टेप" : "Step"} {index + 1}
                  </p>
                  <h3 className="mt-1 font-semibold">{step}</h3>
                  <p className="mt-1 text-sm text-zinc-300">{text}</p>
                </li>
              ))}
            </ol>
          </section>

          {sections.map(({ heading, body }, index) => (
            <section key={heading} aria-labelledby={`lp-section-${index}`}>
              <h2 id={`lp-section-${index}`} className="text-2xl font-bold sm:text-3xl">
                {heading}
              </h2>
              <div className="mt-4 flex flex-col gap-3 text-zinc-300">{body}</div>
            </section>
          ))}

          <section aria-labelledby="lp-faq">
            <h2 id="lp-faq" className="text-2xl font-bold sm:text-3xl">
              {faqTitle}
            </h2>
            <dl className="mt-4 flex flex-col gap-3">
              {faq.map(([question, answer]) => (
                <div key={question} className={card}>
                  <dt className="font-semibold">{question}</dt>
                  <dd className="mt-1 text-sm text-zinc-300">{answer}</dd>
                </div>
              ))}
            </dl>
          </section>

          <nav aria-label="More free tools" lang="en" className="text-center text-sm text-zinc-400">
            <p className="mb-3 font-semibold text-zinc-300">More free tools</p>
            <ul className="flex flex-wrap justify-center gap-2">
              {LANDING_LINKS.filter(([, href]) => href !== path).map(([label, href]) => (
                <li key={href}>
                  <Link href={href} className="inline-block rounded-full border border-white/15 px-3 py-1 hover:border-orange-300 hover:text-orange-300">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </article>
        <Footer />
      </HomeClient>
    </>
  );
}

// Small helpers so page files stay short.
export function Bullets({ items }) {
  return (
    <ul className="flex flex-col gap-2">
      {items.map((item) => (
        <li key={typeof item === "string" ? item : item.key}>• {item}</li>
      ))}
    </ul>
  );
}
