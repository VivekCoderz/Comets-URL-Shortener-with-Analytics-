import Link from "next/link";
import PublicPage from "@/components/PublicPage";
import { CHECKED_ON, COMPETITORS, comparePath } from "@/lib/compare";
import { pageMetadata } from "@/lib/site";

// /compare: links to every comparison page (lib/compare.js) and to the older
// "<name> alternative" landing pages.
const path = "/compare";

export const metadata = pageMetadata({
  title: "Compare URL Shorteners: CometURL vs Bitly, TinyURL, Rebrandly, Short.io · CometURL",
  description: `Side-by-side comparisons of CometURL with Bitly, TinyURL, Rebrandly and Short.io: free plans, prices, analytics, custom domains and limits, with sources checked ${CHECKED_ON}.`,
  path,
});

// The older landing pages about switching from one service.
const ALTERNATIVES = [
  ["Bitly alternative", "/bitly-alternative"],
  ["TinyURL alternative", "/tinyurl-alternative"],
  ["Rebrandly alternative", "/rebrandly-alternative"],
];

const card = "block h-full rounded-2xl border border-white/10 bg-white/5 p-5 transition hover:border-orange-300";

export default function CompareIndexPage() {
  return (
    <PublicPage
      eyebrow="Compare"
      title="Compare CometURL with other URL shorteners"
      intro={`Honest, sourced comparisons: every fact about another service links to its own website (checked ${CHECKED_ON}), and we say plainly what CometURL does not do.`}
      breadcrumbs={[
        { name: "Home", path: "/" },
        { name: "Compare", path },
      ]}
    >
      <section aria-labelledby="compare-list">
        <h2 id="compare-list" className="text-2xl font-bold sm:text-3xl">
          Side-by-side comparisons
        </h2>
        <ul className="mt-4 grid gap-4 sm:grid-cols-2">
          {COMPETITORS.map(({ slug, name }) => (
            <li key={slug}>
              <Link href={comparePath(slug)} className={card}>
                <span className="text-lg font-semibold">CometURL vs {name}</span>
                <span className="mt-1 block text-sm text-zinc-300">
                  Free plan, pricing, analytics, custom domains, QR codes, API, bulk links and teams.
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="compare-alternatives">
        <h2 id="compare-alternatives" className="text-2xl font-bold sm:text-3xl">
          Switching guides
        </h2>
        <ul className="mt-4 grid gap-4 sm:grid-cols-2">
          {ALTERNATIVES.map(([label, href]) => (
            <li key={href}>
              <Link href={href} className={card}>
                <span className="font-semibold">{label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <p className="text-sm text-zinc-400">
        Bitly, TinyURL, Rebrandly and Short.io are trademarks of their owners. CometURL is not affiliated with any of
        them.
      </p>
    </PublicPage>
  );
}
