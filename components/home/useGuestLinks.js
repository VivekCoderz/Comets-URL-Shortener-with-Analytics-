"use client";

import { useEffect, useState } from "react";

// The links this browser made without an account (GET /api/links/guest),
// newest first, each with its click count. [] until loaded, and on any error.
// Read again when the visitor comes back to the tab, so the count moves after
// they open their own link in another tab.
// enabled = false for logged-in users (their links are on the dashboard).
export default function useGuestLinks(enabled) {
  const [links, setLinks] = useState([]);

  useEffect(() => {
    if (!enabled) return;
    let ignore = false;

    async function load() {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/links/guest");
        const body = res.ok ? await res.json() : null;
        if (!ignore && body) setLinks(body.links);
      } catch {
        // Offline: keep what is on the screen.
      }
    }

    load();
    document.addEventListener("visibilitychange", load);
    return () => {
      ignore = true;
      document.removeEventListener("visibilitychange", load);
    };
  }, [enabled]);

  return links;
}
