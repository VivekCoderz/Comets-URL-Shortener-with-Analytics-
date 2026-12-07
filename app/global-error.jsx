"use client";

import "./globals.css";
import StatusPage, { PRIMARY_BUTTON } from "@/components/StatusPage";

// Last-resort error page, used only when the root layout (app/layout.jsx)
// itself crashes. It replaces the whole layout, so it needs its own <html>
// and <body> and loads the global styles itself. Errors inside a page are
// handled by app/error.jsx instead.
export default function GlobalError({ retry }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <title>Something went wrong · CometURL</title>
        <StatusPage
          badge={
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10 text-3xl ring-1 ring-white/15" aria-hidden="true">
              🛠️
            </span>
          }
          title="Something went wrong"
          message="CometURL could not load because of a problem on our side. Your links still work. Please try again."
        >
          <button type="button" onClick={() => retry()} className={PRIMARY_BUTTON}>
            Try again
          </button>
        </StatusPage>
      </body>
    </html>
  );
}
