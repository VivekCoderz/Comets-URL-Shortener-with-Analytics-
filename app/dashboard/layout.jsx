import { Suspense } from "react";
import CommandPalette from "@/components/CommandPalette";
import DashboardNav from "@/components/DashboardNav";
import DashboardViewTracker from "@/components/DashboardViewTracker";

// Private pages: keep them out of search engines.
export const metadata = { title: "Dashboard · CometURL", robots: { index: false, follow: false } };

// Shell for every /dashboard page: navigation + the page itself.
// proxy.js sends logged-out users to /login before any of this loads.
// The nav reads the URL (usePathname) to highlight the current page, which is
// only known at request time, so it streams in inside <Suspense>; the
// placeholder keeps the layout from jumping.
export default function DashboardLayout({ children }) {
  return (
    <div className="flex min-h-screen flex-1 flex-col bg-zinc-50 text-zinc-900 lg:flex-row">
      <Suspense fallback={<div className="h-14 shrink-0 border-b border-zinc-200 bg-white lg:h-auto lg:w-60 lg:border-r lg:border-b-0" />}>
        <DashboardNav />
      </Suspense>
      {/* Ctrl+K search and jump (components/CommandPalette.jsx). */}
      <CommandPalette />
      {/* Optional "dashboard_view" analytics event (only with consent). */}
      <DashboardViewTracker />
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
    </div>
  );
}
