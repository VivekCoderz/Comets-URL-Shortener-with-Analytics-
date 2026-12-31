"use client";

import { useEffect, useState } from "react";

// Loads `url` again every `everyMs` while the tab is visible, so the page
// updates by itself: no scrolling, no reload. The old numbers stay on screen
// until the new ones arrive. Coming back to the tab loads at once.
//   → { data, error, missing }
//     data     the last good answer, or null before the first one
//     error    text when the last try failed (it keeps trying)
//     missing  true after a 404 (not an admin, or nothing there): stops trying
// url = null loads nothing.
export function useLive(url, everyMs) {
  const [state, setState] = useState({ url: null, data: null, error: "", missing: false });

  useEffect(() => {
    if (!url) return;
    let stopped = false;
    let loading = false;
    let timer = null;

    async function load() {
      if (stopped || loading) return;
      clearTimeout(timer);
      if (document.visibilityState !== "visible") return; // onVisible starts it again
      loading = true;
      let again = true;
      try {
        const res = await fetch(url, { cache: "no-store" });
        const body = await res.json().catch(() => null);
        if (stopped) return;
        if (res.status === 404) {
          again = false;
          setState({ url, data: null, error: "", missing: true });
        } else if (!res.ok || !body) {
          throw new Error(body?.error?.message ?? "Could not load the numbers.");
        } else {
          setState({ url, data: body, error: "", missing: false });
        }
      } catch (error) {
        if (!stopped) setState((old) => ({ ...old, error: error.message || "No connection." }));
      } finally {
        loading = false;
        // The next one is planned only after this one ended, so a slow
        // connection never has two requests running.
        if (!stopped && again) timer = setTimeout(load, everyMs);
      }
    }

    load();
    document.addEventListener("visibilitychange", load);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [url, everyMs]);

  if (state.url !== url) {
    return { data: null, error: "", missing: false };
  }
  return state;
}
