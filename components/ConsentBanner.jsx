"use client";

import Link from "next/link";
import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  denyAnalytics,
  gaMeasurementId,
  grantAnalytics,
  OPEN_SETTINGS_EVENT,
  openCookieSettings,
  parseConsent,
  readConsentRaw,
  saveConsent,
  sendPageView,
  subscribeConsent,
} from "@/lib/analytics";

// The cookie question for optional Google Analytics (lib/analytics.js),
// placed once in app/layout.jsx. Shows nothing at all when
// NEXT_PUBLIC_GA_ID is not set.
//   • Not asked yet → a bar at the bottom: Accept / Reject.
//   • Accept → gtag.js loads (next/script) and page views are sent.
//   • Reject → nothing loads; any _ga cookies are deleted.
//   • "Cookie settings" in the footer shows the bar again to change the answer.
export default function ConsentBanner() {
  const gaId = gaMeasurementId();
  if (!gaId) return null;
  return <ConsentManager gaId={gaId} />;
}

// The footer link that reopens the bar (hidden when analytics is off).
export function CookieSettingsButton({ className = "" }) {
  if (!gaMeasurementId()) return null;
  return (
    <button type="button" onClick={openCookieSettings} className={className}>
      Cookie settings
    </button>
  );
}

// "loading" on the server and during hydration (localStorage is unknown
// there), then "unset", "accepted" or "rejected".
function useConsentChoice() {
  const raw = useSyncExternalStore(subscribeConsent, readConsentRaw, () => undefined);
  if (raw === undefined) return "loading";
  const consent = parseConsent(raw);
  if (!consent) return "unset";
  return consent.analytics ? "accepted" : "rejected";
}

function ConsentManager({ gaId }) {
  const choice = useConsentChoice();
  const pathname = usePathname();
  // true after "Cookie settings" is pressed, until a button is chosen.
  const [reopened, setReopened] = useState(false);
  const firstButton = useRef(null);

  // Footer "Cookie settings" → show the bar again and move focus to it.
  useEffect(() => {
    function open() {
      setReopened(true);
      // Wait one frame so the bar exists before focusing it.
      requestAnimationFrame(() => firstButton.current?.focus());
    }
    window.addEventListener(OPEN_SETTINGS_EVENT, open);
    return () => window.removeEventListener(OPEN_SETTINGS_EVENT, open);
  }, []);

  // Apply the saved answer (also when it changes in another tab).
  useEffect(() => {
    if (choice === "accepted") grantAnalytics(gaId);
    if (choice === "rejected") denyAnalytics(gaId);
  }, [choice, gaId]);

  // One page view per page, with the cleaned address (lib/analytics.js).
  useEffect(() => {
    if (choice === "accepted") sendPageView(pathname);
  }, [choice, pathname]);

  function decide(analytics) {
    saveConsent(analytics);
    setReopened(false);
  }

  // Not on password pages of short links (/p/<code>): visitors there only
  // want to reach someone else's link.
  const onLinkPage = pathname?.startsWith("/p/");
  const showBar = !onLinkPage && (choice === "unset" || (reopened && choice !== "loading"));

  return (
    <>
      {choice === "accepted" && (
        <Script
          id="ga-gtag"
          src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`}
          strategy="afterInteractive"
        />
      )}
      {showBar && (
        // Fixed to the bottom, so it never pushes the page around. On the
        // dashboard it starts beside the sidebar (w-64), not over "Log out".
        <div
          role="dialog"
          aria-labelledby="consent-title"
          aria-describedby="consent-text"
          className={`fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-zinc-900 px-4 py-4 text-sm text-white shadow-2xl sm:px-8 ${
            pathname?.startsWith("/dashboard") ? "lg:left-64" : ""
          }`}
        >
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 id="consent-title" className="sr-only">
                Cookie choice
              </h2>
              <p id="consent-text" className="text-zinc-200">
                We&apos;d like to use Google Analytics cookies to see which pages help people.{" "}
                <Link href="/privacy" className="underline hover:text-white">
                  Privacy Policy
                </Link>
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <button
                ref={firstButton}
                type="button"
                onClick={() => decide(true)}
                className="rounded-lg bg-orange-500 px-4 py-2 font-semibold text-white hover:bg-orange-600 focus:ring-4 focus:ring-orange-400/40 focus:outline-none"
              >
                Accept
              </button>
              <button
                type="button"
                onClick={() => decide(false)}
                className="rounded-lg border border-white/30 px-4 py-2 font-semibold text-white hover:bg-white/10 focus:ring-4 focus:ring-white/30 focus:outline-none"
              >
                Reject
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
