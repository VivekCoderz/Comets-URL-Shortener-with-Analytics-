"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import BrandLogo from "@/components/BrandLogo";
import { CookieSettingsButton } from "@/components/ConsentBanner";
import { HOME_FAQ } from "@/lib/faq";
import CopyButton from "@/components/CopyButton";
import { CountUp, Reveal, SpotlightCard } from "@/components/home/motion";
import { PLANS } from "@/lib/plans";
import { TESTIMONIALS } from "@/lib/testimonials";
import { contactEmail, SOCIAL_LINKS } from "@/lib/site";

// Everything below the hero on the home page: live stats, how it works,
// features, developers, pricing, FAQ, final call to action and footer.
// `user` comes from useCurrentUser(): undefined (loading), null (guest) or the user.

const BASE = (
  process.env.NEXT_PUBLIC_BASE_URL ?? "https://cometurl.vercel.app"
).replace(/\/$/, "");

function SectionTitle({ eyebrow, title, text }) {
  return (
    <Reveal className="mx-auto max-w-2xl text-center">
      <p className="text-sm font-semibold tracking-[0.2em] text-orange-300 uppercase">
        {eyebrow}
      </p>
      <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
        {title}
      </h2>
      {text && <p className="mt-3 text-zinc-400">{text}</p>}
    </Reveal>
  );
}

// ---- Live numbers ---------------------------------------------------------
// "Links shortened" and "Clicks tracked" only show once there are at least
// this many links: small numbers make a new product look unused (team
// decision, Dec 2026). The two fixed tiles always show.
const SHOW_LIVE_COUNTS_FROM = 1000;

function StatsBand() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    let ignore = false;
    fetch("/api/stats/public")
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => !ignore && setStats(body))
      .catch(() => {});
    return () => {
      ignore = true;
    };
  }, []);

  // Hidden until the numbers arrive AND are big enough, so a tile never
  // shows a loading box and then disappears.
  const showLive = (stats?.links ?? 0) >= SHOW_LIVE_COUNTS_FROM;
  const items = [
    ...(showLive
      ? [
          { label: "Links shortened", value: stats.links, live: true },
          { label: "Clicks tracked", value: stats.clicks, live: true },
        ]
      : []),
    { label: "Raw IPs stored", value: 0, note: "privacy by design" },
    { label: "API endpoints", value: 4, note: "OpenAPI 3.1" },
  ];

  return (
    <section className="relative mx-auto w-full max-w-6xl px-4 sm:px-8">
      <Reveal
        className={`grid grid-cols-2 gap-px overflow-hidden rounded-3xl border border-white/10 bg-white/10 ${showLive ? "lg:grid-cols-4" : ""}`}
      >
        {items.map((item) => (
          <div key={item.label} className="bg-[#0a1238] px-6 py-7">
            <p className="text-3xl font-bold sm:text-4xl">
              {item.value === undefined ? (
                <span className="inline-block h-9 w-24 animate-pulse rounded-lg bg-white/10" />
              ) : (
                <CountUp value={item.value} />
              )}
            </p>
            <p className="mt-1 flex items-center gap-2 text-sm text-zinc-400">
              {item.live && (
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping-ring absolute inline-flex h-full w-full rounded-full bg-emerald-400" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                </span>
              )}
              {item.label}
              {item.note && (
                <span className="hidden text-zinc-500 sm:inline">
                  · {item.note}
                </span>
              )}
            </p>
          </div>
        ))}
      </Reveal>
    </section>
  );
}

// ---- How it works ---------------------------------------------------------
const STEPS = [
  {
    n: "01",
    title: "Paste",
    text: "Drop in any long link. Pick a custom alias like /geeta-fest if you want.",
  },
  {
    n: "02",
    title: "Brand",
    text: "Design a QR code with your colours and logo. Add expiry, a click limit or a password.",
  },
  {
    n: "03",
    title: "Share & learn",
    text: "Share in one click, then watch clicks, unique visitors, countries and devices live.",
  },
];

function HowItWorks() {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 sm:px-8">
      <SectionTitle
        eyebrow="How it works"
        title="From long link to insights in seconds"
      />
      <div className="relative mt-12 grid gap-6 md:grid-cols-3">
        {/* Connecting line behind the steps (desktop). */}
        <div className="absolute top-8 right-[16%] left-[16%] hidden h-px bg-linear-to-r from-orange-500/0 via-orange-500/50 to-orange-600/0 md:block" />
        {STEPS.map((step, i) => (
          <Reveal key={step.n} delay={i * 150} className="relative text-center">
            <span className="relative mx-auto grid h-16 w-16 place-items-center rounded-2xl border border-white/10 bg-[#0a1238] font-mono text-lg font-bold">
              <span className="bg-linear-to-br from-orange-400 to-amber-300 bg-clip-text text-transparent">
                {step.n}
              </span>
            </span>
            <h3 className="mt-5 text-lg font-semibold">{step.title}</h3>
            <p className="mx-auto mt-2 max-w-xs text-sm text-zinc-400">
              {step.text}
            </p>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

// ---- Feature visuals (decoration, not real data) -------------------------
const BARS = [38, 52, 44, 70, 58, 86, 74, 96, 68, 82, 100, 90];

function ChartVisual() {
  return (
    <div className="mt-6 rounded-2xl border border-white/10 bg-black/20 p-4">
      <div className="flex items-center justify-between text-xs text-zinc-400">
        <span>Clicks · last 12 days</span>
        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
          ▲ example
        </span>
      </div>
      <div className="mt-4 flex h-28 items-end gap-1.5">
        {BARS.map((height, i) => (
          <span
            key={i}
            className="bar flex-1 rounded-t-md bg-linear-to-t from-orange-600 to-amber-300"
            style={{ height: `${height}%`, animationDelay: `${i * 60}ms` }}
          />
        ))}
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
        {[
          ["🇮🇳 India", "72%"],
          ["📱 Mobile", "68%"],
          ["📸 Instagram", "24%"],
        ].map(([label, value]) => (
          <div key={label} className="rounded-lg bg-white/5 px-2 py-1.5">
            <p className="text-zinc-400">{label}</p>
            <p className="font-semibold">{value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

// A QR-looking pattern (deterministic, decoration only).
function QrVisual() {
  const size = 21;
  const isFinder = (x, y) =>
    [
      [0, 0],
      [size - 7, 0],
      [0, size - 7],
    ].some(([fx, fy]) => x >= fx && x < fx + 7 && y >= fy && y < fy + 7);
  const finderOn = (x, y) => {
    const fx = x < 7 ? 0 : size - 7;
    const fy = y < 7 ? 0 : size - 7;
    const dx = x - fx;
    const dy = y - fy;
    return (
      dx === 0 ||
      dy === 0 ||
      dx === 6 ||
      dy === 6 ||
      (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4)
    );
  };
  const cells = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const on = isFinder(x, y)
        ? finderOn(x, y)
        : (x * 7 + y * 13 + x * y) % 5 < 2;
      if (on)
        cells.push(
          <rect
            key={`${x}-${y}`}
            x={x}
            y={y}
            width="1"
            height="1"
            rx={isFinder(x, y) ? 0.15 : 0.45}
          />,
        );
    }
  }
  return (
    <div className="animate-float relative mx-auto mt-6 w-40">
      <div className="absolute -inset-4 rounded-3xl bg-linear-to-br from-orange-500/40 to-orange-600/40 blur-2xl" />
      <div className="relative rounded-2xl bg-white p-3 shadow-2xl">
        <svg
          viewBox={`0 0 ${size} ${size}`}
          className="h-auto w-full fill-[#3b1d8f]"
        >
          {cells}
          <rect
            x="8"
            y="8"
            width="5"
            height="5"
            rx="1.2"
            className="fill-white"
          />
        </svg>
        <span className="absolute top-1/2 left-1/2 grid h-8 w-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-lg bg-linear-to-br from-orange-500 to-orange-600 text-xs font-bold text-white">
          C
        </span>
      </div>
    </div>
  );
}

function TerminalVisual() {
  return (
    <div className="mt-6 overflow-hidden rounded-2xl border border-white/10 bg-black/40 font-mono text-xs">
      <div className="flex gap-1.5 border-b border-white/10 px-3 py-2">
        <span className="h-2.5 w-2.5 rounded-full bg-red-400/70" />
        <span className="h-2.5 w-2.5 rounded-full bg-yellow-400/70" />
        <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
      </div>
      <pre className="overflow-x-auto p-3 leading-relaxed text-zinc-300">
        <span className="text-orange-300">$</span> curl -X POST /api/v1/links \
        {"\n"}
        {"  "}-H{" "}
        <span className="text-emerald-300">
          &quot;Authorization: Bearer sk_…&quot;
        </span>
        {"\n"}
        <span className="text-zinc-500">→ 201 </span>
        <span className="text-sky-300">{`{ "shortUrl": ".../fest" }`}</span>
        <span className="animate-blink ml-0.5 inline-block h-3.5 w-1.5 translate-y-0.5 bg-zinc-300" />
      </pre>
    </div>
  );
}

function ShieldVisual() {
  return (
    <div className="relative mx-auto mt-6 grid h-32 w-32 place-items-center">
      <span className="animate-ping-ring absolute h-20 w-20 rounded-full border border-emerald-400/50" />
      <span className="animate-ping-ring absolute h-20 w-20 rounded-full border border-emerald-400/50 [animation-delay:1.2s]" />
      <span className="relative grid h-20 w-20 place-items-center rounded-3xl bg-linear-to-br from-emerald-400/25 to-amber-300/25 text-4xl ring-1 ring-emerald-400/40">
        🛡️
      </span>
    </div>
  );
}

const RULES = [
  ["⏳", "Expiry date"],
  ["🎯", "Click limit"],
  ["🔒", "Password"],
  ["✏️", "Edit destination"],
  ["⏸️", "Pause / resume"],
  ["🔤", "Custom alias"],
];

const SHARE = [
  "WhatsApp",
  "LinkedIn",
  "Instagram",
  "X / Twitter",
  "Telegram",
  "Facebook",
  "Email",
  "SMS",
];

function FeatureBento() {
  return (
    <section
      id="features"
      className="mx-auto w-full max-w-6xl scroll-mt-24 px-4 sm:px-8"
    >
      <SectionTitle
        eyebrow="Features"
        title="Everything a link needs. Nothing it doesn't."
        text="Built for college fests, creators and developers. Fast redirects, honest numbers, strong safety."
      />

      {/* grid-cols-1 on phones: a plain "grid" column grows to fit its widest
          content (the sharing marquee below is ~1,700px wide), which made every
          card here wider than the screen. */}
      <div className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-6">
        <Reveal className="md:col-span-4">
          <SpotlightCard className="p-6 sm:p-8">
            <p className="text-sm font-semibold text-sky-300">Real analytics</p>
            <h3 className="mt-2 text-2xl font-semibold">
              Numbers you can trust
            </h3>
            <p className="mt-2 max-w-md text-sm text-zinc-400">
              Bots, link previews and refreshes are filtered out. Unique
              visitors, QR scans, countries, devices and referrers, day
              by day in Indian time. Export to CSV on Pro and Business.
            </p>
            <ChartVisual />
          </SpotlightCard>
        </Reveal>

        <Reveal delay={120} className="md:col-span-2">
          <SpotlightCard className="p-6 sm:p-8">
            <p className="text-sm font-semibold text-orange-300">Custom QR</p>
            <h3 className="mt-2 text-2xl font-semibold">QR codes on brand</h3>
            <p className="mt-2 text-sm text-zinc-400">
              Your colours and logo, as PNG, JPG or SVG. Every scan is
              counted separately.
            </p>
            <QrVisual />
          </SpotlightCard>
        </Reveal>

        <Reveal className="md:col-span-2">
          <SpotlightCard className="p-6 sm:p-8">
            <p className="text-sm font-semibold text-emerald-300">
              Safety first
            </p>
            <h3 className="mt-2 text-2xl font-semibold">Phishing not welcome</h3>
            <p className="mt-2 text-sm text-zinc-400">
              A malware and phishing check on every link, and a weekly re-check of
              links in use. Private
              addresses and link chains are blocked.
            </p>
            <ShieldVisual />
          </SpotlightCard>
        </Reveal>

        <Reveal delay={120} className="md:col-span-2">
          <SpotlightCard className="p-6 sm:p-8">
            <p className="text-sm font-semibold text-amber-300">Link rules</p>
            <h3 className="mt-2 text-2xl font-semibold">You stay in control</h3>
            <ul className="mt-5 grid grid-cols-2 gap-2 text-sm">
              {RULES.map(([icon, label]) => (
                <li
                  key={label}
                  className="flex items-center gap-2 rounded-xl bg-white/5 px-3 py-2 transition hover:bg-white/10"
                >
                  <span aria-hidden="true">{icon}</span>
                  {label}
                </li>
              ))}
            </ul>
          </SpotlightCard>
        </Reveal>

        <Reveal delay={240} className="md:col-span-2">
          <SpotlightCard className="p-6 sm:p-8">
            <p className="text-sm font-semibold text-pink-300">Developer API</p>
            <h3 className="mt-2 text-2xl font-semibold">
              Links from your code
            </h3>
            <p className="mt-2 text-sm text-zinc-400">
              REST API with scoped keys and rate limits.
            </p>
            <TerminalVisual />
          </SpotlightCard>
        </Reveal>

        <Reveal className="md:col-span-6">
          <SpotlightCard className="py-6">
            <p className="px-6 text-sm text-zinc-400 sm:px-8">
              <span className="font-semibold text-white">
                One-click sharing
              </span>{" "}
              to wherever your audience is
            </p>
            <div className="relative mt-4 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]">
              <div className="animate-marquee flex w-max gap-3">
                {[...SHARE, ...SHARE].map((name, i) => (
                  <span
                    key={`${name}-${i}`}
                    className="rounded-full border border-white/10 bg-white/5 px-5 py-2 text-sm whitespace-nowrap text-zinc-200"
                  >
                    {name}
                  </span>
                ))}
              </div>
            </div>
          </SpotlightCard>
        </Reveal>
      </div>
    </section>
  );
}

// ---- Developers -----------------------------------------------------------
const SNIPPETS = {
  cURL: `curl -X POST "${BASE}/api/v1/links" \\
  -H "Authorization: Bearer $COMETS_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{ "longUrl": "https://example.com/fest", "alias": "fest" }'`,
  JavaScript: `const res = await fetch("${BASE}/api/v1/links", {
  method: "POST",
  headers: {
    Authorization: \`Bearer \${process.env.COMETS_KEY}\`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ longUrl: "https://example.com/fest", alias: "fest" }),
});
const { link } = await res.json();
console.log(link.shortUrl);`,
  Python: `import os, requests

res = requests.post(
    "${BASE}/api/v1/links",
    headers={"Authorization": f"Bearer {os.environ['COMETS_KEY']}"},
    json={"longUrl": "https://example.com/fest", "alias": "fest"},
)
print(res.json()["link"]["shortUrl"])`,
};

function Developers() {
  const [tab, setTab] = useState("cURL");

  return (
    <section className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 sm:px-8 lg:grid-cols-2">
      <Reveal>
        <p className="text-sm font-semibold tracking-[0.2em] text-orange-300 uppercase">
          For developers
        </p>
        <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
          A real API, documented like one
        </h2>
        <p className="mt-3 text-zinc-400">
          Create links and read analytics from SMS reminders, e-commerce
          backends or your fest website.
        </p>
        <ul className="mt-6 flex flex-col gap-3 text-sm text-zinc-300">
          {[
            "OpenAPI 3.1 spec: import into Postman or generate a client",
            "Interactive docs with a live “Try it” console",
            "Scoped keys (links:read, links:write, analytics:read), stored only as hashes",
            "X-RateLimit-* headers on every answer",
          ].map((item) => (
            <li key={item} className="flex gap-3">
              <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-orange-500/20 text-xs text-orange-300">
                ✓
              </span>
              {item}
            </li>
          ))}
        </ul>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/docs"
            className="rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-zinc-900 transition hover:bg-zinc-200"
          >
            Read the docs →
          </Link>
          <a
            href="/api/v1/openapi.json"
            className="rounded-xl border border-white/20 px-5 py-2.5 text-sm font-semibold transition hover:bg-white/10"
          >
            openapi.json
          </a>
        </div>
      </Reveal>

      <Reveal delay={150}>
        <div className="relative">
          <div className="absolute -inset-6 rounded-[2rem] bg-linear-to-br from-orange-600/30 to-orange-600/20 blur-3xl" />
          <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#030720] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-2">
              <div role="tablist" aria-label="Language" className="flex">
                {Object.keys(SNIPPETS).map((name) => (
                  <button
                    key={name}
                    type="button"
                    role="tab"
                    aria-selected={tab === name}
                    onClick={() => setTab(name)}
                    className={`relative px-4 py-3 text-xs font-medium transition ${
                      tab === name
                        ? "text-white"
                        : "text-zinc-500 hover:text-zinc-300"
                    }`}
                  >
                    {name}
                    {tab === name && (
                      <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-linear-to-r from-orange-500 to-orange-600" />
                    )}
                  </button>
                ))}
              </div>
              <CopyButton
                text={SNIPPETS[tab]}
                label="Copy"
                className="!border-white/10 !bg-white/5 !py-1 !text-xs !text-zinc-200"
              />
            </div>
            <pre
              key={tab}
              className="animate-fade-up overflow-x-auto p-5 font-mono text-[13px] leading-relaxed text-zinc-200"
            >
              {SNIPPETS[tab]}
            </pre>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

// ---- Testimonials ----------------------------------------------------------
// Real people only (lib/testimonials.js). Nothing shows while that list is empty.
function Testimonials() {
  if (TESTIMONIALS.length === 0) return null;
  return (
    <section className="mx-auto w-full max-w-6xl px-4 sm:px-8">
      <SectionTitle eyebrow="Testimonials" title="What our users say" />
      <div className="mt-12 grid gap-4 md:grid-cols-3">
        {TESTIMONIALS.map(({ quote, name, role }, i) => (
          <Reveal key={name} delay={i * 120}>
            <figure className="flex h-full flex-col justify-between gap-5 rounded-3xl border border-white/10 bg-white/5 p-6">
              <blockquote className="text-zinc-200">“{quote}”</blockquote>
              <figcaption className="text-sm">
                <span className="block font-semibold">{name}</span>
                <span className="text-zinc-400">{role}</span>
              </figcaption>
            </figure>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

// ---- Pricing teaser -------------------------------------------------------
function PricingTeaser() {
  return (
    <section className="mx-auto w-full max-w-5xl px-4 sm:px-8">
      <SectionTitle
        eyebrow="Pricing"
        title="Start free. Upgrade when you take off."
      />
      <div className="mt-12 grid gap-4 md:grid-cols-3">
        {Object.values(PLANS).map((plan, i) => (
          <Reveal key={plan.id} delay={i * 120}>
            <SpotlightCard
              className={`p-7 ${plan.id === "pro" ? "ring-1 ring-orange-500/60" : ""}`}
            >
              <div className="flex items-baseline justify-between">
                <h3 className="text-lg font-semibold">{plan.name}</h3>
                <p>
                  <span className="text-3xl font-bold">₹{plan.priceInr}</span>
                  <span className="text-sm text-zinc-400"> / month</span>
                </p>
              </div>
              <ul className="mt-5 flex flex-col gap-2 text-sm text-zinc-300">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex gap-2">
                    <span className="text-emerald-400">✓</span>
                    {feature}
                  </li>
                ))}
              </ul>
            </SpotlightCard>
          </Reveal>
        ))}
      </div>
      <Reveal className="mt-6 text-center">
        <Link
          href="/pricing"
          className="text-sm font-semibold text-orange-300 hover:text-orange-200"
        >
          Compare plans →
        </Link>
      </Reveal>
    </section>
  );
}

// ---- FAQ ------------------------------------------------------------------
// The questions live in lib/faq.js.
const FAQ = HOME_FAQ;

function Faq() {
  return (
    <section className="mx-auto w-full max-w-3xl px-4 sm:px-8">
      <SectionTitle eyebrow="FAQ" title="Questions, answered" />
      <div className="mt-10 flex flex-col gap-3">
        {FAQ.map(([question, answer], i) => (
          <Reveal key={question} delay={i * 60}>
            <details className="group rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-4 transition-colors open:bg-white/[0.06]">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                {question}
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/10 text-lg transition-transform duration-300 group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-zinc-400">
                {answer}
              </p>
            </details>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

// ---- Final call to action + footer ---------------------------------------
function FinalCta({ user }) {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 sm:px-8">
      <Reveal>
        <div className="relative overflow-hidden rounded-[2rem] border border-white/10 px-6 py-16 text-center">
          <div className="animate-gradient absolute inset-0 bg-linear-to-r from-orange-600/40 via-orange-600/30 to-orange-600/40" />
          <div className="bg-grid absolute inset-0" />
          <div className="relative">
            <h2 className="text-3xl font-bold tracking-tight sm:text-5xl">
              {user
                ? `Welcome back${user.name ? `, ${user.name.split(" ")[0]}` : ""}`
                : "Ready to launch your links?"}
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-zinc-200">
              {user
                ? "Your links and analytics are waiting in the dashboard."
                : "Free forever plan. No credit card. Set up in under a minute."}
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              {user ? (
                <Link
                  href="/dashboard"
                  className="rounded-xl bg-white px-6 py-3 font-semibold text-zinc-900 transition hover:scale-[1.03]"
                >
                  Open dashboard →
                </Link>
              ) : (
                <>
                  <Link
                    href="/signup"
                    className="rounded-xl bg-white px-6 py-3 font-semibold text-zinc-900 transition hover:scale-[1.03]"
                  >
                    Create free account
                  </Link>
                  <a
                    href="#top"
                    className="rounded-xl border border-white/30 px-6 py-3 font-semibold transition hover:bg-white/10"
                  >
                    Try without an account
                  </a>
                </>
              )}
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

// Site footer: plain links to every public page, so people and search
// engines can reach them all from anywhere. [label, href, lang?]
export function Footer() {
  const email = contactEmail();
  const columns = [
    [
      "Product",
      [
        ["URL shortener", "/"],
        ["Features", "/features"],
        ["Blog", "/blog"],
        ["Pricing", "/pricing"],
        ["Link analytics", "/url-shortener-with-analytics"],
        ["Link management", "/link-management"],
        ["For business", "/url-shortener-for-business"],
        ["Dashboard", "/dashboard"],
        ["Report a link", "/report"],
      ],
    ],
    [
      "Free tools",
      [
        ["Free URL shortener", "/free-url-shortener"],
        ["Custom URL shortener", "/custom-url-shortener"],
        ["QR code generator", "/qr-code-generator"],
        ["Google review QR code", "/google-review-qr-code"],
        ["Restaurant menu QR code", "/restaurant-menu-qr-code"],
        ["Business card QR code", "/business-card-qr-code"],
        ["UTM link builder", "/utm-link-builder"],
        ["Bulk URL shortener", "/bulk-url-shortener"],
        ["SMS link shortener", "/sms-link-shortener"],
        ["WhatsApp link generator", "/whatsapp-link-shortener"],
        ["Instagram bio link", "/instagram-bio-link"],
        ["QR code kaise banaye", "/qr-code-kaise-banaye"],
        ["WhatsApp link kaise banaye", "/whatsapp-link-kaise-banaye"],
        ["लिंक छोटा कैसे करें", "/link-chhota-kaise-kare", "hi"],
      ],
    ],
    [
      "Compare",
      [
        ["Compare overview", "/compare"],
        ["Choosing a shortener", "/best-url-shortener"],
        ["Bitly alternative", "/bitly-alternative"],
        ["TinyURL alternative", "/tinyurl-alternative"],
        ["Rebrandly alternative", "/rebrandly-alternative"],
      ],
    ],
    [
      "Developers",
      [
        ["API docs", "/docs"],
        ["OpenAPI spec", "/api/v1/openapi.json"],
        ["Status", "/api/health"],
      ],
    ],
    [
      "Account",
      [
        ["Log in", "/login"],
        ["Sign up", "/signup"],
        ["API keys", "/dashboard/api-keys"],
      ],
    ],
    [
      "Legal",
      [
        ["Privacy", "/privacy"],
        ["Terms", "/terms"],
        ["Acceptable use", "/acceptable-use"],
      ],
    ],
  ];
  return (
    <footer className="mt-8 border-t border-white/10">
      <div className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-x-6 gap-y-10 px-4 py-12 sm:px-8 md:grid-cols-3 lg:grid-cols-4">
        <div className="col-span-2 sm:col-span-1">
          <BrandLogo tone="dark" size="md" />
          <p className="mt-3 text-sm text-zinc-400">
            Short links, branded QR codes and honest analytics. Shorten • Share
            • Track.
          </p>
          <p className="mt-3 text-sm text-zinc-400">
            Contact:{" "}
            <a href={`mailto:${email}`} className="text-zinc-300 transition hover:text-white">
              {email}
            </a>
          </p>
          <p className="mt-3 text-sm text-zinc-400">
            Follow us:{" "}
            {SOCIAL_LINKS.map(({ name, url }, index) => (
              <span key={name}>
                {index > 0 && " • "}
                <a href={url} target="_blank" rel="noopener noreferrer" className="text-zinc-300 transition hover:text-white">
                  {name}
                </a>
              </span>
            ))}
          </p>
        </div>
        {columns.map(([title, links]) => (
          <div key={title}>
            <p className="text-sm font-semibold">{title}</p>
            <ul className="mt-3 flex flex-col gap-2 text-sm text-zinc-400">
              {links.map(([label, href, lang]) => (
                <li key={href}>
                  <a href={href} lang={lang} className="transition hover:text-white">
                    {label}
                  </a>
                </li>
              ))}
              {/* Reopens the Google Analytics cookie question (hidden when analytics is off). */}
              {title === "Legal" && (
                <li>
                  <CookieSettingsButton className="transition hover:text-white" />
                </li>
              )}
            </ul>
          </div>
        ))}
      </div>
      <p className="border-t border-white/5 py-6 text-center text-xs text-zinc-500">
        Built by Team Comets · Tripti Mittal, Vivek Garg
      </p>
    </footer>
  );
}

export default function LandingSections({ user }) {
  return (
    <div className="flex flex-col gap-20 pb-4 sm:gap-28">
      <StatsBand />
      <HowItWorks />
      <FeatureBento />
      <Developers />
      <Testimonials />
      <PricingTeaser />
      <Faq />
      <FinalCta user={user} />
      <Footer />
    </div>
  );
}
