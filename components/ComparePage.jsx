import Link from "next/link";
import PublicPage from "@/components/PublicPage";
import { Bullets } from "@/components/LandingPage";
import {
  CHECKED_ON,
  COMETURL_LIMITS,
  COMETURL_ROWS,
  COMPARE_ROWS,
  comparePath,
  sourcesFor,
  UNVERIFIED_LABEL,
} from "@/lib/compare";
import { PLANS } from "@/lib/plans";
import { pageMetadata } from "@/lib/site";

// One layout for every /compare/<slug> page. All facts come from lib/compare.js
// (competitors from their own websites, CometURL from our code), so the pages
// only decide how to show them. No ratings, scores or review data on purpose.

// Title, description and canonical URL for /compare/<slug>.
export function compareMetadata(competitor) {
  return pageMetadata({
    // No "· CometURL" at the end: the name is already first, and Google cuts
    // titles after about 60 characters.
    title: `CometURL vs ${competitor.name}: Plans, Analytics and Limits Compared`,
    description: `CometURL and ${competitor.name} side by side: free plan, pricing, analytics, custom domains, QR codes, API, bulk links and teams, with a source for every ${competitor.name} fact (checked ${CHECKED_ON}).`,
    path: comparePath(competitor.slug),
  });
}

// Opens the competitor's page in a new tab. noopener: their page can't control ours.
function SourceLink({ href, children }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-orange-300 underline hover:text-orange-200">
      {children}
    </a>
  );
}

// One competitor cell: each fact with its source, then "Not verified" if
// something in this row could not be checked.
function CompetitorCell({ row, officialSite }) {
  return (
    <ul className="flex flex-col gap-2">
      {row.facts.map((fact) => (
        <li key={fact.text}>
          {fact.text} <SourceLink href={fact.sourceUrl}>Source</SourceLink>
        </li>
      ))}
      {row.unverified && (
        <li className="text-zinc-400">
          <SourceLink href={officialSite}>{UNVERIFIED_LABEL}</SourceLink>
          <span className="block text-xs">({row.unverified})</span>
        </li>
      )}
    </ul>
  );
}

const card = "rounded-2xl border border-white/10 bg-white/5 p-5";

export default function ComparePage({ competitor }) {
  const { name, officialSite, slug } = competitor;
  const crumbs = [
    { name: "Home", path: "/" },
    { name: "Compare", path: "/compare" },
    { name, path: comparePath(slug) },
  ];

  // Questions every comparison page answers, then the competitor's own.
  const faq = [
    [
      "How was this comparison made?",
      `Every ${name} fact was read on ${name}'s own website on ${competitor.checkedOn} and links to the page it came from. Anything we could not check is marked "${UNVERIFIED_LABEL}". The CometURL column comes from our own app's limits.`,
    ],
    ...competitor.faq,
    [
      "Can I use my own domain on CometURL?",
      `Yes, on ${PLANS.pro.name} (up to ${PLANS.pro.customDomains} domains) and ${PLANS.business.name} (up to ${PLANS.business.customDomains}), e.g. go.yourbrand.com. On ${PLANS.free.name}, every short link uses the CometURL domain.`,
    ],
  ];

  return (
    <PublicPage
      eyebrow="Compare"
      title={`CometURL vs ${name}`}
      intro={`An honest side-by-side of what each service offers, including what CometURL does not do. ${name} facts were checked on their official pages on ${competitor.checkedOn}; plans change, so check their site before you decide.`}
      breadcrumbs={crumbs}
      width="max-w-5xl"
    >
      <section aria-labelledby="compare-table">
        <h2 id="compare-table" className="text-2xl font-bold sm:text-3xl">
          Feature by feature
        </h2>
        <div className="mt-4 overflow-x-auto rounded-2xl border border-white/10">
          <table className="w-full min-w-[640px] text-left text-sm">
            <caption className="sr-only">
              CometURL compared with {name}, checked {competitor.checkedOn}
            </caption>
            <thead className="bg-white/5 text-zinc-200">
              <tr>
                <th scope="col" className="w-40 px-4 py-3">Topic</th>
                <th scope="col" className="px-4 py-3">CometURL</th>
                <th scope="col" className="px-4 py-3">{name}</th>
              </tr>
            </thead>
            <tbody className="align-top text-zinc-300">
              {COMPARE_ROWS.map(({ id, label }) => (
                <tr key={id} className="border-t border-white/10">
                  <th scope="row" className="px-4 py-3 font-semibold text-zinc-100">{label}</th>
                  <td className="px-4 py-3">
                    <ul className="flex flex-col gap-2">
                      {COMETURL_ROWS[id].map((text) => (
                        <li key={text}>{text}</li>
                      ))}
                    </ul>
                  </td>
                  <td className="px-4 py-3">
                    <CompetitorCell row={competitor.rows[id]} officialSite={officialSite} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="compare-fit" className="grid gap-4 sm:grid-cols-2">
        <h2 id="compare-fit" className="sr-only">
          Which one fits you
        </h2>
        <div className={card}>
          <h3 className="text-xl font-semibold">Where CometURL is a good fit</h3>
          <div className="mt-3 text-sm text-zinc-300">
            <Bullets items={competitor.cometFit} />
          </div>
        </div>
        <div className={card}>
          <h3 className="text-xl font-semibold">Where {name} may suit you better</h3>
          <div className="mt-3 text-sm text-zinc-300">
            <Bullets items={competitor.suitsBetter} />
          </div>
        </div>
      </section>

      <section aria-labelledby="compare-limits">
        <h2 id="compare-limits" className="text-2xl font-bold sm:text-3xl">
          What CometURL does not do
        </h2>
        <div className="mt-4 text-zinc-300">
          <Bullets items={COMETURL_LIMITS} />
        </div>
      </section>

      <section aria-labelledby="compare-faq">
        <h2 id="compare-faq" className="text-2xl font-bold sm:text-3xl">
          Questions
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

      <section className={`${card} text-center`}>
        <h2 className="text-2xl font-bold">Try CometURL now</h2>
        <p className="mt-2 text-zinc-300">Shorten a link in seconds, no account needed.</p>
        <Link
          href="/"
          className="mt-4 inline-block rounded-xl bg-linear-to-r from-orange-500 to-orange-600 px-6 py-3 font-semibold hover:opacity-90"
        >
          Shorten a link
        </Link>
      </section>

      <section aria-labelledby="compare-sources">
        <h2 id="compare-sources" className="text-xl font-bold">
          Sources (checked {competitor.checkedOn})
        </h2>
        <ul className="mt-3 flex flex-col gap-1 text-sm break-all text-zinc-300">
          <li>
            <SourceLink href={officialSite}>{officialSite}</SourceLink> ({name} home page)
          </li>
          {sourcesFor(competitor).map((url) => (
            <li key={url}>
              <SourceLink href={url}>{url}</SourceLink>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-sm text-zinc-400">
          {name} and other product names are trademarks of their owners. CometURL is not affiliated with, endorsed by
          or connected to {name}.
        </p>
        <p className="mt-2 text-sm text-zinc-400">
          <Link href="/compare" className="underline hover:text-white">
            See all comparisons
          </Link>
          {competitor.alternativePath && (
            <>
              {" · "}
              <Link href={competitor.alternativePath} className="underline hover:text-white">
                {name} alternative
              </Link>
            </>
          )}
        </p>
      </section>
    </PublicPage>
  );
}
