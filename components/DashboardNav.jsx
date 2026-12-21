"use client";

import Link from "next/link";
import BrandLogo from "@/components/BrandLogo";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import LogoutButton from "@/app/dashboard/logout-button";
import { CookieSettingsButton } from "@/components/ConsentBanner";
import { OPEN_PALETTE_EVENT } from "@/components/CommandPalette";

// Dashboard navigation: a sidebar on wide screens, a top bar with a menu
// button on phones (PRD section 6: usable down to 360 px wide).

const NAVIGATION = [
  { label: "Overview", href: "/dashboard", icon: "📊" },
  { label: "My links", href: "/dashboard/links", icon: "🔗" },
  { label: "Bulk shorten", href: "/dashboard/links/bulk", icon: "📦" },
  { label: "Link Guardian", href: "/dashboard/guardian", icon: "🛡️" },
  { label: "Domains", href: "/dashboard/domains", icon: "🌐" },
  { label: "API keys", href: "/dashboard/api-keys", icon: "🔑" },
  { label: "Plan & billing", href: "/dashboard/billing", icon: "⭐" },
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

export default function DashboardNav() {
  const pathname = usePathname();
  const me = useMe();
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* Phones and small tablets: top bar + slide-down menu. */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-zinc-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
        <Logo />
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls="mobile-nav"
          className="rounded-lg border border-zinc-200 px-3 py-1.5 text-sm font-medium"
        >
          {open ? "Close" : "Menu"}
        </button>
      </header>
      {open && (
        <div
          id="mobile-nav"
          className="flex flex-col gap-3 border-b border-zinc-200 bg-white px-4 py-4 lg:hidden"
        >
          <SearchButton onClick={() => setOpen(false)} />
          <NavLinks pathname={pathname} onNavigate={() => setOpen(false)} me={me} />
          <Account me={me} />
          <LogoutButton />
          {/* Reopens the analytics consent bar (renders nothing when GA is off). */}
          <CookieSettingsButton className={COOKIE_BUTTON_CLASS} />
        </div>
      )}

      {/* Wide screens: fixed sidebar. */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col gap-6 border-r border-zinc-200 bg-white px-4 py-6 lg:flex">
        <Logo />
        <SearchButton />
        <NavLinks pathname={pathname} me={me} />
        <div className="mt-auto flex flex-col gap-2">
          <Account me={me} />
          <LogoutButton />
          {/* Reopens the analytics consent bar (renders nothing when GA is off). */}
          <CookieSettingsButton className={COOKIE_BUTTON_CLASS} />
        </div>
      </aside>
    </>
  );
}
