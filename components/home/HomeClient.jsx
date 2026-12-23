"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import CopyButton from "@/components/CopyButton";
import QrDesigner from "@/components/QrDesigner";
import ShareButtons from "@/components/ShareButtons";
import SiteHeader from "@/components/SiteHeader";
import useCurrentUser from "@/components/useCurrentUser";
import HomeTools from "@/components/home/HomeTools";
import LandingSections from "@/components/home/LandingSections";
import RecentLinks from "@/components/home/RecentLinks";
import useGuestLinks from "@/components/home/useGuestLinks";
import { RotatingWord } from "@/components/home/motion";
import { HOME_PATHS, HOME_TEXT } from "@/lib/homeText";

// The guest shortener used by the home page "/" (PRD section 10) and the
// landing pages (components/LandingPage.jsx). app/page.jsx is a server component that
// adds the page's metadata and structured data around this.
//   hero      optional { badge, title, highlight, subtitle, guestNote } to change the headline
//   children  optional content shown instead of the home page sections
//   breadcrumbs optional <Breadcrumbs /> shown under the header (landing pages)
//   lang      "en" or "hi" (the Hindi home page /hi). All home page text is in lib/homeText.js
//   source    "home" or "landing", only for the optional Google Analytics event
//   Before Shorten → screen 01 (dark hero with the URL box).
//   After Shorten  → screen 02 (your short link is ready + copy).
//   The QR designer and share buttons (CMT-38, FR-10 + FR-10b) are on screen 02.
// Logged in: the header shows Dashboard instead of Log in / Sign up, and
// links made here are saved to the account (the login cookie is sent).

export default function HomeClient({ hero = null, breadcrumbs = null, children = null, source = "home", lang = "en" }) {
  // The link returned by POST /api/links, or null while the form is shown.
  const [link, setLink] = useState(null);
  const user = useCurrentUser();

  // A new link and an existing one picked in the duplicate prompt both show the result view.
  return link ? (
    <Result link={link} user={user} lang={lang} onReset={() => setLink(null)} />
  ) : (
    <Hero user={user} lang={lang} hero={hero} breadcrumbs={breadcrumbs} source={source} onCreated={(created) => setLink(created)}>
      {children}
    </Hero>
  );
}

// The header button that opens the same page in the other language.
const LANG_LINKS = {
  en: { href: HOME_PATHS.hi, lang: "hi", label: "हिंदी" },
  hi: { href: HOME_PATHS.en, lang: "en", label: "English" },
};

// Screen 01: animated hero, then the rest of the landing page.
function Hero({ user, lang, hero, breadcrumbs, source, onCreated, children }) {
  const t = HOME_TEXT[lang];
  // Devanagari has marks above and below the letters: tight lines cut them off.
  const headingLines = lang === "hi" ? "leading-[1.35]" : "leading-[1.05]";
  const firstName = user?.name ? user.name.split(" ")[0] : "";

  return (
    <div
      id="top"
      lang={lang}
      className="relative flex flex-1 flex-col overflow-x-clip bg-[#050B2B] text-white"
    >
      {/* Background: drifting colour glows, a faint grid and a few comets.
          Decoration only (aria-hidden), and still for reduced-motion users. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[900px] overflow-hidden"
      >
        <div className="animate-aurora absolute -top-40 -left-32 h-[520px] w-[520px] rounded-full bg-orange-600/35 blur-[110px]" />
        <div className="animate-aurora absolute -top-32 -right-40 h-[480px] w-[480px] rounded-full bg-blue-600/25 blur-[110px] [animation-delay:-6s]" />
        <div className="animate-aurora absolute top-72 left-1/3 h-[420px] w-[420px] rounded-full bg-blue-700/20 blur-[120px] [animation-delay:-12s]" />
        <div className="bg-grid absolute inset-0" />
        {[
          ["10%", "75%", "0s"],
          ["4%", "45%", "2.5s"],
          ["22%", "95%", "4.8s"],
        ].map(([top, left, delay]) => (
          <span
            key={left}
            className="animate-comet absolute h-px w-40 bg-linear-to-r from-white to-transparent"
            style={{ top, left, animationDelay: delay }}
          >
            <span className="absolute top-1/2 left-0 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-white shadow-[0_0_12px_4px_rgba(255,154,46,0.85)]" />
          </span>
        ))}
      </div>

      {/* Landing pages have no copy in the other language, so no button there. */}
      <SiteHeader dark user={user} controlled text={t.header} langLink={hero ? null : LANG_LINKS[lang]} />

      {breadcrumbs && (
        <div className="relative mx-auto w-full max-w-6xl px-4 sm:px-8">
          {breadcrumbs}
        </div>
      )}

      <main className="relative mx-auto flex w-full max-w-4xl flex-col items-center gap-6 px-4 pt-16 pb-24 text-center sm:pt-24">
        <p className="animate-fade-up flex items-center gap-2 rounded-full border border-white/15 bg-white/5 py-1 pr-4 pl-1 text-sm text-zinc-200 backdrop-blur">
          <span className="rounded-full bg-linear-to-r from-orange-500 to-orange-600 px-2.5 py-0.5 text-xs font-semibold">
            {user ? t.hero.userTag : t.hero.guestTag}
          </span>
          {user
            ? t.hero.welcome(firstName)
            : (hero?.badge ?? t.hero.guestBadge)}
        </p>

        {hero ? (
          <h1 className="animate-fade-up text-4xl leading-[1.08] font-bold tracking-tight [animation-delay:40ms] sm:text-6xl">
            {hero.title}
            <br />
            <span className="animate-gradient bg-linear-to-r from-orange-400 via-amber-200 to-orange-400 bg-clip-text text-transparent">
              {hero.highlight}
            </span>
          </h1>
        ) : (
          <h1 className={`animate-fade-up text-5xl font-bold tracking-tight [animation-delay:40ms] sm:text-7xl ${headingLines}`}>
            {/* Screen readers and search engines read one clear sentence. */}
            <span className="sr-only">{t.hero.srTitle}</span>
            <span aria-hidden="true">
              {t.hero.title}
              <br />
              <span className="animate-gradient bg-linear-to-r from-orange-400 via-amber-200 to-orange-400 bg-clip-text text-transparent">
                <RotatingWord words={t.hero.words} />
              </span>
            </span>
          </h1>
        )}
        <p className="animate-fade-up max-w-xl text-lg text-zinc-300 [animation-delay:80ms]">
          {hero?.subtitle ?? t.hero.subtitle}
          {user ? "" : (hero?.guestNote ?? t.hero.guestNote)}
        </p>

        <div className="animate-fade-up relative w-full max-w-3xl [animation-delay:120ms]">
          <div className="absolute -inset-1 rounded-3xl bg-linear-to-r from-orange-500/40 via-amber-300/30 to-orange-500/40 opacity-70 blur-xl" />
          <div className="relative">
            {/* The tabs are only on the home pages; landing pages are about one tool. */}
            <HomeTools lang={lang} tabs={!hero} source={source} onCreated={onCreated} />
          </div>
        </div>

        <RecentLinks user={user} onOpen={onCreated} lang={lang} />

        {!hero && (
          <Link href="/sample-analytics" className="text-sm font-semibold text-orange-300 hover:text-orange-200">
            📊 {t.hero.demoLink} →
          </Link>
        )}

        <ul className="animate-fade-up mt-4 grid w-full max-w-3xl grid-cols-2 gap-3 [animation-delay:160ms] md:grid-cols-4">
          {t.hero.chips.map((feature) => (
            <li
              key={feature.title}
              className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-left backdrop-blur transition duration-300 hover:-translate-y-0.5 hover:border-white/25"
            >
              <span aria-hidden="true" className="text-xl">
                {feature.icon}
              </span>
              <span>
                <span className="block text-sm font-semibold">
                  {feature.title}
                </span>
                <span className="block text-xs text-zinc-400">
                  {feature.text}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </main>

      {children ?? <LandingSections user={user} lang={lang} />}
    </div>
  );
}

// Screen 02 (left column)
function Result({ link, user, lang, onReset }) {
  const t = HOME_TEXT[lang].result;

  // The button was pressed further down the page: show the new link first.
  useEffect(() => window.scrollTo({ top: 0, behavior: "instant" }), []);

  // "comets.vercel.app/geeta-fest" → host part in grey, code in colour.
  const shortUrlText = link.shortUrl.replace(/^https?:\/\//, "");
  const host = shortUrlText.slice(0, shortUrlText.length - link.code.length);
  // Guests see the click count only; everything else needs an account.
  const guestLinks = useGuestLinks(user === null);
  const clicks = guestLinks.find((item) => item.code === link.code)?.totalClicks ?? link.totalClicks ?? 0;

  return (
    <div lang={lang} className="flex flex-1 flex-col bg-orange-50/60 text-zinc-900">
      <SiteHeader dark={false} user={user} controlled text={HOME_TEXT[lang].header} />

      <main className="animate-fade-up mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-8">
        <section className="relative overflow-hidden rounded-2xl bg-[#050B2B] p-6 text-white">
          <div className="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full bg-blue-600/25 blur-3xl" />
          <p className="relative flex items-center gap-2 text-sm text-zinc-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            {t.ready}
          </p>
          <div className="relative mt-3 flex flex-wrap items-center justify-between gap-4">
            <p className="font-mono text-2xl font-semibold break-all sm:text-3xl">
              <span className="text-zinc-300">{host}</span>
              <span className="bg-linear-to-r from-orange-400 to-amber-300 bg-clip-text text-transparent">
                {link.code}
              </span>
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <CopyButton text={link.shortUrl} label={t.copy} />
              <ShareButtons shortUrl={link.shortUrl} />
            </div>
          </div>
          <p
            className="relative mt-2 truncate text-sm text-zinc-400"
            title={link.longUrl}
          >
            → {link.longUrl.replace(/^https?:\/\//, "")}
          </p>
        </section>

        {/* QR designer (FR-10, CMT-38). Guests' QR is made in the browser and not saved. */}
        <QrDesigner mode="guest" code={link.code} shortUrl={link.shortUrl} longUrl={link.longUrl} />

        <section className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-linear-to-r from-orange-500 to-orange-600 p-6 text-white sm:flex-row sm:items-center">
          {user ? (
            <>
              <div>
                <h2 className="text-lg font-semibold">{t.savedTitle}</h2>
                <p className="text-sm text-white/85">
                  {t.savedText}
                </p>
              </div>
              <Link
                href={
                  link.id ? `/dashboard/links/${link.id}` : "/dashboard/links"
                }
                className="shrink-0 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-orange-600 hover:bg-white/90"
              >
                {t.analytics}
              </Link>
            </>
          ) : (
            <>
              <div>
                <h2 className="text-lg font-semibold">
                  {t.guestTitle(clicks)}
                </h2>
                <p className="text-sm text-white/85">
                  {t.guestText}
                </p>
              </div>
              <Link
                href="/signup"
                className="shrink-0 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-orange-600 hover:bg-white/90"
              >
                {t.signup}
              </Link>
            </>
          )}
        </section>

        <button
          type="button"
          onClick={onReset}
          className="self-center text-sm font-medium text-orange-600 hover:underline"
        >
          {t.again}
        </button>
      </main>
    </div>
  );
}
