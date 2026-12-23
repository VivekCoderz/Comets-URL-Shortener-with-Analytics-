"use client";

import Link from "next/link";
import BrandLogo from "@/components/BrandLogo";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import LogoutButton from "@/app/dashboard/logout-button";
import { CookieSettingsButton } from "@/components/ConsentBanner";
import { OPEN_PALETTE_EVENT } from "@/components/CommandPalette";

// Dashboard navigation: a sidebar on wide screens, a top bar with a menu
// button that opens the same sidebar as a drawer on phones (PRD section 6:
// usable down to 360 px wide). In both, only the list of pages scrolls; the
// account card and "Log out" stay visible at the bottom.

const NAVIGATION = [
  { label: "Overview", href: "/dashboard", icon: "📊" },
  { label: "My links", href: "/dashboard/links", icon: "🔗" },
  { label: "Bulk shorten", href: "/dashboard/links/bulk", icon: "📦" },
  { label: "Link Guardian", href: "/dashboard/guardian", icon: "🛡️" },
  { label: "Domains", href: "/dashboard/domains", icon: "🌐" },
  { label: "API keys", href: "/dashboard/api-keys", icon: "🔑" },
  { label: "Plan & billing", href: "/dashboard/billing", icon: "⭐" },
  { label: "Email alerts", href: "/dashboard/emails", icon: "✉️" },
  { label: "Activity", href: "/dashboard/activity", icon: "🕘" },
  { label: "API docs", href: "/docs", icon: "📘" },
];

// Same look as the "Log out" button next to it.
const COOKIE_BUTTON_CLASS =
  "rounded-md px-3 py-2 text-left text-sm font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900";

function isActive(pathname, href) {
  if (href === "/dashboard") return pathname === href;
  // "Bulk shorten" lives under "My links": on /dashboard/links/bulk only the
  // more exact item (the longer href) is highlighted.
  const longer = NAVIGATION.some(
    (item) => item.href.length > href.length && pathname.startsWith(item.href),
  );
  return pathname.startsWith(href) && !longer;
}

function Logo() {
  return (
    <BrandLogo href="/dashboard" tone="light" size="sm" className="px-3" />
  );
}

// Who is logged in and on which plan, from GET /api/auth/me.
// me.monthlyClicks = { used, limit } or null (lib/clicks.js getMonthlyClicks).
function useMe() {
  const [me, setMe] = useState(null);
  useEffect(() => {
    let ignore = false;
    fetch("/api/auth/me")
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => !ignore && setMe(body?.user ? { ...body.user, monthlyClicks: body.clicks ?? null } : null))
      .catch(() => {});
    return () => {
      ignore = true;
    };
  }, []);
  return me;
}

// Only the team sees this one (me.isAdmin, lib/admin.js).
const ADMIN_ITEM = { label: "Admin", href: "/dashboard/admin", icon: "🛠️" };

function NavLinks({ pathname, onNavigate, me }) {
  const items = me?.isAdmin ? [...NAVIGATION, ADMIN_ITEM] : NAVIGATION;
  return (
    <nav aria-label="Dashboard" className="flex flex-col gap-1">
      {items.map(({ label, href, icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium ${
              active
                ? "bg-orange-50 text-orange-700"
                : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
            }`}
          >
            <span aria-hidden="true">{icon}</span>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

// Opens the Ctrl+K palette (components/CommandPalette.jsx).
function SearchButton({ onClick }) {
  return (
    <button
      type="button"
      onClick={() => {
        onClick?.();
        window.dispatchEvent(new Event(OPEN_PALETTE_EVENT));
      }}
      className="flex items-center gap-2 rounded-lg border border-zinc-200 px-3 py-2 text-sm text-zinc-500 hover:bg-zinc-50"
    >
      <span aria-hidden="true">⌕</span>
      <span className="flex-1 text-left">Search</span>
      <kbd className="rounded border border-zinc-200 px-1.5 text-[10px]">Ctrl K</kbd>
    </button>
  );
}

function Account({ me }) {
  if (!me) return null;
  return (
    <div className="rounded-xl border border-zinc-200 px-3 py-2.5">
      <p className="truncate text-sm font-medium" title={me.email}>
        {me.name || me.email}
      </p>
      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-500">
        <span
          className={`rounded-full px-1.5 py-0.5 font-semibold ${
            me.plan !== "free"
              ? "bg-linear-to-r from-orange-500 to-orange-600 text-white"
              : "bg-zinc-100 text-zinc-600"
          }`}
        >
          {me.plan.toUpperCase()}
        </span>
        {me.dailyLinkLimit} links / day
      </p>
      {me.monthlyClicks && <MonthlyClicks {...me.monthlyClicks} />}
    </div>
  );
}

// "1,234 of 2,00,000 clicks this month", with a thin bar. At the plan's limit
// the links still open, but new clicks are not counted until next month
// (India time), so we say that instead of the numbers.
function MonthlyClicks({ used, limit }) {
  const full = used >= limit;
  const percent = Math.min(100, Math.round((used / limit) * 100));
  const format = (n) => n.toLocaleString("en-IN");
  return (
    <div
      className="mt-2"
      title="Clicks counted in your analytics this month (India time). After the limit, links still open but new clicks are not counted until next month."
    >
      <p className={`text-xs ${full ? "font-medium text-red-600" : "text-zinc-500"}`}>
        {full ? "Monthly clicks used up · counting resumes next month" : `${format(used)} of ${format(limit)} clicks this month`}
      </p>
      <div
        className="mt-1 h-1 overflow-hidden rounded-full bg-zinc-100"
        role="progressbar"
        aria-label="Clicks counted this month"
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={used}
      >
        <div
          className={`h-full rounded-full ${full ? "bg-red-500" : percent >= 80 ? "bg-amber-500" : "bg-orange-500"}`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

// The part shared by the sidebar and the phone drawer. The middle scrolls on
// its own (min-h-0 lets it shrink, overscroll-contain keeps the page behind
// still), so "Log out" is never pushed off a short screen.
function NavBody({ pathname, me, onNavigate }) {
  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-4 pb-4">
        <SearchButton onClick={onNavigate} />
        <NavLinks pathname={pathname} onNavigate={onNavigate} me={me} />
      </div>
      <div className="flex shrink-0 flex-col gap-1 border-t border-zinc-200 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {/* A phone held sideways is too short for the card: keep room for the pages. */}
        <div className="[@media(max-height:30rem)]:hidden">
          <Account me={me} />
        </div>
        <LogoutButton />
        {/* Reopens the analytics consent bar (renders nothing when GA is off).
            The click bubbles up here, so the drawer closes and the bar can be seen. */}
        <div className="flex flex-col" onClick={onNavigate}>
          <CookieSettingsButton className={COOKIE_BUTTON_CLASS} />
        </div>
      </div>
    </>
  );
}

// Phones and small tablets: the sidebar as a drawer. <dialog> (like
// components/Modal.jsx) keeps keyboard focus inside, closes on Esc and sits
// above everything else. app/globals.css stops the page behind it scrolling.
function MobileDrawer({ open, onClose, children }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // Turned to landscape or resized until the real sidebar shows: close.
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 64rem)");
    const onChange = () => wide.matches && onClose();
    wide.addEventListener("change", onChange);
    return () => wide.removeEventListener("change", onChange);
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      id="mobile-nav"
      aria-label="Menu"
      onClose={onClose}
      // A click on the dark area beside the drawer lands on <dialog> itself.
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
      className="m-0 h-dvh max-h-none w-[min(85vw,20rem)] max-w-none bg-white p-0 text-zinc-900 shadow-2xl backdrop:bg-zinc-900/50"
    >
      {open && <div className="flex h-full flex-col">{children}</div>}
    </dialog>
  );
}

export default function DashboardNav() {
  const pathname = usePathname();
  const me = useMe();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      {/* Phones and small tablets: top bar + drawer. */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-zinc-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
        <Logo />
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-controls="mobile-nav"
          className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium"
        >
          Menu
        </button>
      </header>
      <MobileDrawer open={open} onClose={close}>
        <div className="flex shrink-0 items-center justify-between px-4 py-3">
          <Logo />
          <button
            type="button"
            onClick={close}
            className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium"
          >
            Close
          </button>
        </div>
        <NavBody pathname={pathname} me={me} onNavigate={close} />
      </MobileDrawer>

      {/* Wide screens: fixed sidebar. */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-zinc-200 bg-white lg:flex">
        <div className="shrink-0 px-4 pt-6 pb-5">
          <Logo />
        </div>
        <NavBody pathname={pathname} me={me} />
      </aside>
    </>
  );
}
