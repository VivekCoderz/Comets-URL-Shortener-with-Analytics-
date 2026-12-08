"use client";

import Link from "next/link";
import { useEffect } from "react";
import StatusPage, { PRIMARY_BUTTON } from "@/components/StatusPage";

// Shown when a public page crashes while rendering (a "500" page). Error
// pages must be client components. retry() asks Next.js to load the page
// again; if it works this time, the page replaces this message.
// The dashboard has its own error page (app/dashboard/error.jsx).
export default function ErrorPage({ error, retry }) {
  useEffect(() => {
    // Shows up in the browser console; the server log has the full error.
    console.error(error);
  }, [error]);

  return (
    <>
      {/* Client components can't export metadata, so the tab title is set here. */}
      <title>Something went wrong · CometURL</title>
      <StatusPage
        badge={
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10 text-3xl ring-1 ring-white/15" aria-hidden="true">
            🛠️
          </span>
        }
        title="Something went wrong"
        message="This page could not load because of a problem on our side. Your links still work. Please try again."
      >
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button type="button" onClick={() => retry()} className={PRIMARY_BUTTON}>
            Try again
          </button>
          <Link href="/" className="mt-2 rounded-xl border border-white/25 px-5 py-2.5 text-sm font-semibold transition hover:bg-white/10">
            Go to the home page
          </Link>
        </div>
      </StatusPage>
    </>
  );
}
