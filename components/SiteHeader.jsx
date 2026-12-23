"use client";

import Link from "next/link";
import BrandLogo from "@/components/BrandLogo";
import { useEffect, useState } from "react";
import LogoutButton from "@/app/dashboard/logout-button";
import useCurrentUser from "@/components/useCurrentUser";
import { PLANS } from "@/lib/plans";

// Top bar of the public pages (home, pricing).
// Logged in  → "Dashboard" button + avatar with the user's initial.
// Guest      → "Log in" + "Sign up free".
// While we don't know yet, a placeholder of the same size keeps the bar still.
// Phones (below md) get a ☰ button that opens the NAV links in a dropdown,
// plus "Sign up free" for guests (that button is hidden in the bar on phones)
// or "Log out" for logged-in users.

export function Logo({ dark = true }) {
  // Full logo on tablets/desktop, icon only on small phones.
  return <BrandLogo tone={dark ? "dark" : "light"} size="md" compact />;
}

// Real pages (not "#section" links), so search engines can follow them too.
const NAV = [
  { label: "Features", href: "/features" },
  { label: "QR codes", href: "/qr-code-generator" },
  { label: "Developers", href: "/docs" },
  { label: "Blog", href: "/blog" },
  { label: "Pricing", href: "/pricing" },
];

// Pages that already know the user pass it in (user + controlled), so the
// header does not ask the server a second time.
//   text      other wording for the Hindi home page (lib/homeText.js `header`)
//   langLink  { href, lang, label } of the same page in the other language,
//             shown as a button; only the home pages have one
export default function SiteHeader({
  dark = true,
  user: givenUser,
  controlled = false,
  text = {},
  langLink = null,
}) {
  const fetchedUser = useCurrentUser({ skip: controlled });
  const user = controlled ? givenUser : fetchedUser;
  // Glass background once the page is scrolled.
  const [scrolled, setScrolled] = useState(false);
  // Phone menu (☰) open or closed.
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Escape closes the phone menu.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event) => event.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const muted = dark
    ? "text-zinc-300 hover:text-white"
    : "text-zinc-600 hover:text-zinc-900";
  // The open menu needs the glass background too, even at the top of the page.
  const bar = scrolled || menuOpen
    ? dark
      ? "border-white/10 bg-[#050B2B]/75 backdrop-blur-xl"
      : "border-zinc-200 bg-white/80 backdrop-blur-xl"
    : "border-transparent";

  return (
    <header
      className={`sticky top-0 z-40 w-full border-b transition-colors duration-300 ${bar}`}
    >
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-8">
        <Logo dark={dark} />

        <nav
          aria-label="Main"
          className="hidden items-center gap-1 text-sm font-medium md:flex"
        >
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-lg px-3 py-2 transition-colors ${muted}`}
            >
              {text.nav?.[item.href] ?? item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2 text-sm font-medium">
          {langLink && (
            <Link
              href={langLink.href}
              hrefLang={langLink.lang}
              lang={langLink.lang}
              className={`rounded-lg px-2 py-2 whitespace-nowrap transition ${muted}`}
            >
              {langLink.label}
            </Link>
          )}
          {user === undefined ? (
            <span
              className={`h-9 w-36 animate-pulse rounded-lg ${dark ? "bg-white/10" : "bg-zinc-100"}`}
            />
          ) : user ? (
            <>
              <Link
                href="/dashboard"
                className="group flex items-center gap-1.5 rounded-lg bg-linear-to-r from-orange-500 to-orange-600 px-4 py-2 text-white shadow-lg shadow-orange-500/25 transition hover:shadow-orange-500/40"
              >
                {text.dashboard ?? "Dashboard"}
                <span
                  aria-hidden="true"
                  className="transition-transform group-hover:translate-x-0.5"
                >
                  →
                </span>
              </Link>
              <Link
                href="/dashboard/billing"
                title={`${user.name || user.email} · ${PLANS[user.plan]?.name ?? "Free"} plan`}
                className="relative grid h-9 w-9 place-items-center rounded-full bg-white/10 font-semibold text-white ring-1 ring-white/20"
              >
                <span className={dark ? "" : "text-zinc-900"}>
                  {(user.name || user.email).charAt(0).toUpperCase()}
                </span>
                {user.plan !== "free" && (
                  <span className="absolute -right-1 -bottom-1 rounded-full bg-linear-to-r from-orange-500 to-orange-600 px-1 text-[9px] leading-4 font-bold text-white">
                    {/* Short so it fits on the avatar: BIZ for Business. */}
                    {user.plan === "business" ? "BIZ" : "PRO"}
                  </span>
                )}
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className={`rounded-lg border px-4 py-2 transition ${
                  dark
                    ? "border-white/25 text-white hover:bg-white/10"
                    : "border-zinc-200 bg-white text-zinc-900 hover:bg-zinc-50"
                }`}
              >
                {text.login ?? "Log in"}
              </Link>
              <Link
                href="/signup"
                className="hidden rounded-lg bg-linear-to-r from-orange-500 to-orange-600 px-4 py-2 text-white shadow-lg shadow-orange-500/25 transition hover:shadow-orange-500/40 sm:block"
              >
                {text.signup ?? "Sign up free"}
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-controls="site-menu"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            className={`grid h-9 w-9 place-items-center rounded-lg border transition md:hidden ${
              dark
                ? "border-white/25 text-white hover:bg-white/10"
                : "border-zinc-200 bg-white text-zinc-900 hover:bg-zinc-50"
            }`}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              {menuOpen ? (
                <path d="M6 6l12 12M18 6L6 18" />
              ) : (
                <path d="M4 7h16M4 12h16M4 17h16" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          id="site-menu"
          aria-label="Menu"
          className={`absolute inset-x-0 top-full max-h-[calc(100dvh-100%)] overflow-y-auto overscroll-contain border-b px-4 pb-4 shadow-2xl md:hidden ${
            dark
              ? "border-white/10 bg-[#050B2B]"
              : "border-zinc-200 bg-white"
          }`}
        >
          <ul className="flex flex-col gap-1 pt-2 text-base font-medium">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className={`block rounded-lg px-3 py-3 transition-colors ${muted} ${dark ? "hover:bg-white/5" : "hover:bg-zinc-50"}`}
                >
                  {text.nav?.[item.href] ?? item.label}
                </Link>
              </li>
            ))}
          </ul>
          {user === null && (
            <Link
              href="/signup"
              onClick={() => setMenuOpen(false)}
              className="mt-3 block rounded-lg bg-linear-to-r from-orange-500 to-orange-600 px-4 py-3 text-center text-base font-semibold text-white shadow-lg shadow-orange-500/25"
            >
              {text.signup ?? "Sign up free"}
            </Link>
          )}
          {user && (
            <div className={`mt-2 flex flex-col border-t pt-2 ${dark ? "border-white/10" : "border-zinc-200"}`}>
              <LogoutButton
                className={`rounded-lg px-3 py-3 text-left text-base font-medium disabled:opacity-50 ${muted}`}
              />
            </div>
          )}
        </nav>
      )}
    </header>
  );
}
