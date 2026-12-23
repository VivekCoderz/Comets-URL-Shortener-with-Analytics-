"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { ACTION_EVENT, parseConsent, readConsentRaw } from "@/lib/analytics";

// Tells our own server which page is open, for the admin page's live view
// (POST /api/visit, lib/siteVisits.js). Placed once in app/layout.jsx.
// Shows nothing and stores nothing in the browser: no cookie, no local storage.
//
// Sends nothing when the visitor pressed Reject in the cookie bar, or their
// browser asks not to be tracked (Global Privacy Control / Do Not Track).

const BEAT_MS = 20_000; // "still here", only while the tab is visible

// A random number for this open page, so two people with the same phone model
// on the same Wi-Fi are counted as two. It only lives in this variable: a
// reload makes a new one. (undefined on http pages, where browsers don't offer
// randomUUID; the server then counts the browser as one person.)
let tab;

// Where the visitor came from is only known on the first page after loading.
let arrivalSent = false;
// React runs effects twice in development: don't count the same page twice.
let lastView = { path: null, at: 0 };

function mayTrack(pathname) {
  // Pages of other people's short links: visitors there only want to pass through.
  if (!pathname || pathname.startsWith("/p/") || pathname.startsWith("/preview/")) return false;
  if (navigator.webdriver || navigator.globalPrivacyControl || navigator.doNotTrack === "1") return false;
  return parseConsent(readConsentRaw())?.analytics !== false;
}

async function send(message) {
  if (!mayTrack(message.path)) return true;
  try {
    const res = await fetch("/api/visit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...message, tab: (tab ??= crypto.randomUUID?.()) }),
      keepalive: true, // still arrives when the visitor leaves the page
    });
    return res.ok ? (await res.json()).known : true;
  } catch {
    return true; // offline: never disturb the page for this
  }
}

function sendView(path) {
  const now = Date.now();
  if (lastView.path === path && now - lastView.at < 1000) return;
  lastView = { path, at: now };

  const message = { type: "view", path };
  if (!arrivalSent) {
    arrivalSent = true;
    const query = new URLSearchParams(window.location.search);
    message.referrer = document.referrer.slice(0, 2000);
    message.utmSource = (query.get("utm_source") ?? "").slice(0, 200);
    message.utmCampaign = (query.get("utm_campaign") ?? "").slice(0, 200);
  }
  send(message);
}

export default function SiteTracker() {
  const pathname = usePathname();

  useEffect(() => {
    sendView(pathname);

    async function beat() {
      if (document.visibilityState !== "visible") return;
      // Also after coming back to the tab, which puts this page on the live list again.
      const known = await send({ type: "beat", path: pathname });
      if (!known) sendView(pathname);
    }
    function onAction(event) {
      send({ type: "action", path: pathname, action: event.detail.name, params: event.detail.params });
    }
    // Closed, left, or another tab or app in front: not on the site any more.
    // Phones often fire no other event than this one when a page is closed.
    function onVisibility() {
      if (document.visibilityState === "hidden") send({ type: "leave", path: pathname });
      else beat();
    }
    const timer = setInterval(beat, BEAT_MS);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener(ACTION_EVENT, onAction);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener(ACTION_EVENT, onAction);
    };
  }, [pathname]);

  return null;
}
