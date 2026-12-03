"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import useCurrentUser from "@/components/useCurrentUser";

// Top bar of the public pages (home, pricing).
// Logged in  → "Dashboard" button + avatar with the user's initial.
// Guest      → "Log in" + "Sign up free".
// While we don't know yet, a placeholder of the same size keeps the bar still.

export function Logo({ dark = true }) {
  return (
    <Link
      href="/"
      className={`group flex items-center gap-2 text-lg font-semibold tracking-tight ${dark ? "text-white" : "text-zinc-900"}`}
    >
      <span className="relative block h-7 w-7 rounded-lg bg-linear-to-br from-violet-500 to-cyan-500 transition-transform duration-300 group-hover:rotate-12">
        <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-white" />
      </span>
      Comets
    </Link>
  );
}

const NAV = [
  { label: "Features", href: "/#features" },
  { label: "Developers", href: "/docs" },
  { label: "Pricing", href: "/pricing" },
];

// Pages that already know the user pass it in (user + controlled), so the
// header does not ask the server a second time.
export default function SiteHeader({
  dark = true,
  user: givenUser,
  controlled = false,
}) {
  const fetchedUser = useCurrentUser({ skip: controlled });
  const user = controlled ? givenUser : fetchedUser;
  // Glass background once the page is scrolled.
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const muted = dark
    ? "text-zinc-300 hover:text-white"
    : "text-zinc-600 hover:text-zinc-900";
  const bar = scrolled
    ? dark
      ? "border-white/10 bg-[#0b1020]/75 backdrop-blur-xl"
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
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2 text-sm font-medium">
          {user === undefined ? (
            <span
              className={`h-9 w-36 animate-pulse rounded-lg ${dark ? "bg-white/10" : "bg-zinc-100"}`}
            />
          ) : user ? (
            <>
              <Link
                href="/dashboard"
                className="group flex items-center gap-1.5 rounded-lg bg-linear-to-r from-violet-500 to-cyan-500 px-4 py-2 text-white shadow-lg shadow-violet-500/25 transition hover:shadow-violet-500/40"
              >
                Dashboard
                <span
                  aria-hidden="true"
                  className="transition-transform group-hover:translate-x-0.5"
                >
                  →
                </span>
              </Link>
              <Link
                href="/dashboard/billing"
                title={`${user.name || user.email} · ${user.plan === "pro" ? "Pro" : "Free"} plan`}
                className="relative grid h-9 w-9 place-items-center rounded-full bg-white/10 font-semibold text-white ring-1 ring-white/20"
              >
                <span className={dark ? "" : "text-zinc-900"}>
                  {(user.name || user.email).charAt(0).toUpperCase()}
                </span>
                {user.plan === "pro" && (
                  <span className="absolute -right-1 -bottom-1 rounded-full bg-linear-to-r from-violet-500 to-cyan-500 px-1 text-[9px] leading-4 font-bold text-white">
                    PRO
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
                Log in
              </Link>
              <Link
                href="/signup"
                className="hidden rounded-lg bg-linear-to-r from-violet-500 to-cyan-500 px-4 py-2 text-white shadow-lg shadow-violet-500/25 transition hover:shadow-violet-500/40 sm:block"
              >
                Sign up free
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
