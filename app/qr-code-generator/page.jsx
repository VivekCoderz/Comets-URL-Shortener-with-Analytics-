import Link from "next/link";
import JsonLd from "@/components/JsonLd";
import HomeClient from "@/components/home/HomeClient";
import { appJsonLd, faqJsonLd, howToJsonLd } from "@/lib/site";

// /qr-code-generator: landing page for people searching "free QR code
// generator". Same working tool as the home page (paste a link → short link
// + QR code with your colours and logo), with QR-specific help below.
const title = "Free QR Code Generator with Logo & Scan Tracking · CometURL";
const description =
  "Make a free QR code for any link in seconds. Add your colours and logo, download a high-resolution PNG, and see how many people scanned it.";

export const metadata = {
  title,
  description,
  alternates: { canonical: "/qr-code-generator" },
  openGraph: { title, description, url: "/qr-code-generator" },
  twitter: { title, description },
};

const STEPS = [
  ["Paste your link", "Put the web address you want people to open in the box above and press Shorten."],
  ["Design the QR code", "Pick colours, add your logo and choose a size from 128 to 1024 pixels."],
  ["Download and print", "Download the PNG and put it on posters, menus, ID cards or slides."],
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
    "Can I add my logo?",
    "Yes. Upload a PNG or JPG logo; it is placed in the middle and the code uses strong error correction so it still scans.",
  ],
];

export default function QrCodeGeneratorPage() {
  return (
    <>
      <JsonLd
        data={[
          appJsonLd({ name: "CometURL QR Code Generator", description, path: "/qr-code-generator" }),
          howToJsonLd({ name: "How to make a QR code with your logo", steps: STEPS }),
          faqJsonLd(QR_FAQ),
        ]}
      />
      <HomeClient
        hero={{
          badge: "Free QR code generator · No watermark",
          title: "QR codes with your logo,",
          highlight: "and real scan counts",
          subtitle: "Paste a link, design the QR code with your colours and logo, and download it in seconds.",
        }}
      >
        <article className="relative mx-auto flex w-full max-w-4xl flex-col gap-14 px-4 pb-24 sm:px-8">
          <section aria-labelledby="qr-steps">
            <h2 id="qr-steps" className="text-2xl font-bold sm:text-3xl">
              How to make a QR code
            </h2>
            <ol className="mt-6 grid gap-4 sm:grid-cols-2">
              {STEPS.map(([step, text], index) => (
                <li key={step} className="rounded-2xl border border-white/10 bg-white/5 p-5">
                  <p className="text-sm font-semibold text-orange-300">Step {index + 1}</p>
                  <h3 className="mt-1 font-semibold">{step}</h3>
                  <p className="mt-1 text-sm text-zinc-300">{text}</p>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="qr-why">
            <h2 id="qr-why" className="text-2xl font-bold sm:text-3xl">
              Why a short link inside your QR code?
            </h2>
            <ul className="mt-4 flex flex-col gap-2 text-zinc-300">
              <li>• A shorter link makes a simpler QR code that scans faster from further away.</li>
              <li>• You can change the destination later without printing the QR code again.</li>
              <li>• You see scans by day, country and device, and they don&apos;t mix with normal clicks.</li>
              <li>• Every destination is checked with Google Safe Browsing, so your printed code can&apos;t be turned into a trap.</li>
            </ul>
          </section>

          <section aria-labelledby="qr-faq">
            <h2 id="qr-faq" className="text-2xl font-bold sm:text-3xl">
              QR code questions
            </h2>
            <dl className="mt-4 flex flex-col gap-3">
              {QR_FAQ.map(([question, answer]) => (
                <div key={question} className="rounded-2xl border border-white/10 bg-white/5 p-5">
                  <dt className="font-semibold">{question}</dt>
                  <dd className="mt-1 text-sm text-zinc-300">{answer}</dd>
                </div>
              ))}
            </dl>
          </section>

          <p className="text-center text-sm text-zinc-400">
            Need short links too? See <Link href="/features" className="text-orange-300 hover:underline">all features</Link>{" "}
            or <Link href="/" className="text-orange-300 hover:underline">shorten a link</Link>.
          </p>
        </article>
      </HomeClient>
    </>
  );
}
