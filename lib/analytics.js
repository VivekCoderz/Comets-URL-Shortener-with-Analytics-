import { getEnv } from "@/lib/env";
import { PLANS } from "@/lib/plans";
import { PUBLIC_PAGES } from "@/lib/site";

// Optional Google Analytics 4, only with the visitor's consent.
// Safe to import in the browser (no secrets, no server-only code).
//
// How it fits together:
//   1. NEXT_PUBLIC_GA_ID not set → nothing here does anything, ever.
//   2. components/ConsentBanner.jsx asks once and saves the answer in
//      localStorage (saveConsent). Until "Accept", no Google script loads.
//   3. Accept → grantAnalytics(): Consent Mode defaults (everything denied),
//      then analytics_storage granted (ads stay denied), then gtag.js loads.
//   4. track("url_shortened", {...}) sends an event, but only names and
//      values from the EVENTS list below. Never a user id, an email, a short
//      code or a destination URL.
//   5. Reject (now or later) → denyAnalytics(): events stop and the _ga
//      cookies are deleted.

// ---- Settings ---------------------------------------------------------------

// The measurement id ("G-…"), or null when analytics is switched off.
export function gaMeasurementId() {
  return getEnv({ publicOnly: true }).NEXT_PUBLIC_GA_ID ?? null;
}

// ---- The saved choice (localStorage) ------------------------------------------

// The version goes up if the question ever changes, so everyone is asked again.
export const CONSENT_KEY = "cometurl-consent";
export const CONSENT_VERSION = 1;
// Sent on window when the choice changes or "Cookie settings" is pressed.
export const CONSENT_EVENT = "cometurl:consent";
export const OPEN_SETTINGS_EVENT = "cometurl:cookie-settings";

// The value we store: { v: 1, analytics: true | false, at: "2026-12-08T…" }.
export function makeConsent(analytics, now = new Date()) {
  return { v: CONSENT_VERSION, analytics: analytics === true, at: now.toISOString() };
}

// Turns the stored text back into a choice. Anything broken, old or strange
// counts as "not asked yet" (null), so the banner simply shows again.
export function parseConsent(raw) {
  if (typeof raw !== "string" || raw === "") return null;
  try {
    const value = JSON.parse(raw);
    if (value?.v !== CONSENT_VERSION || typeof value.analytics !== "boolean") return null;
    return { v: value.v, analytics: value.analytics, at: typeof value.at === "string" ? value.at : null };
  } catch {
    return null;
  }
}

// The raw stored text (null if none, or if storage is blocked).
export function readConsentRaw() {
  try {
    return globalThis.localStorage?.getItem(CONSENT_KEY) ?? null;
  } catch {
    return null; // private mode / storage turned off
  }
}

export function saveConsent(analytics) {
  const value = makeConsent(analytics);
  try {
    globalThis.localStorage?.setItem(CONSENT_KEY, JSON.stringify(value));
  } catch {
    // Storage blocked: the choice still applies until the page is closed.
  }
  globalThis.window?.dispatchEvent(new Event(CONSENT_EVENT));
  return value;
}

// For useSyncExternalStore: call `onChange` when the choice changes, in this
// tab (our own event) or in another tab (the browser's "storage" event).
export function subscribeConsent(onChange) {
  window.addEventListener(CONSENT_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CONSENT_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

// The footer's "Cookie settings" link calls this to show the banner again.
export function openCookieSettings() {
  globalThis.window?.dispatchEvent(new Event(OPEN_SETTINGS_EVENT));
}

// ---- Allowed events ------------------------------------------------------------

// The only events and parameters ever sent. A list means "one of these
// values"; "boolean" means true or false. Anything else is dropped.
const PLAN_IDS = Object.keys(PLANS);
const AUTH_METHODS = ["email", "google"];
export const EVENTS = {
  url_shortened: { source: ["home", "dashboard", "landing", "bulk"], has_alias: "boolean" },
  sign_up: { method: AUTH_METHODS },
  login: { method: AUTH_METHODS },
  qr_download: {},
  link_copied: {},
  dashboard_view: {},
  upgrade_cta_click: { plan: PLAN_IDS },
  plan_changed: { plan: PLAN_IDS },
};

// { name, params } with only allowed values, or null for an unknown event.
export function cleanEvent(name, params = {}) {
  const rules = Object.hasOwn(EVENTS, name) ? EVENTS[name] : null;
  if (!rules) return null;
  const clean = {};
  for (const [key, rule] of Object.entries(rules)) {
    const value = params?.[key];
    const ok = rule === "boolean" ? typeof value === "boolean" : rule.includes(value);
    if (ok) clean[key] = value;
  }
  return { name, params: clean };
}

// ---- Page addresses ----------------------------------------------------------------

// Pages whose address holds nothing private. Every other address (short
// links, /p/<code>, unknown pages) is sent as "/other", and the dashboard
// page of one link as "/dashboard/links/[id]". Query strings are never sent.
const SAFE_PATHS = new Set([
  ...PUBLIC_PAGES.map((page) => page.path),
  "/login",
  "/expired",
  "/unsafe",
  "/link-not-found",
  "/link-scheduled",
  "/dashboard",
  "/dashboard/activity",
  "/dashboard/api-keys",
  "/dashboard/billing",
  "/dashboard/domains",
  "/dashboard/emails",
  "/dashboard/guardian",
  "/dashboard/links",
  "/dashboard/links/bulk",
]);

export function cleanPath(pathname) {
  const path = String(pathname ?? "").split(/[?#]/)[0].replace(/(.)\/+$/, "$1") || "/";
  if (SAFE_PATHS.has(path)) return path;
  if (/^\/blog\/[a-z0-9-]+$/.test(path)) return path; // blog posts
  if (/^\/dashboard\/links\/[^/]+$/.test(path)) return "/dashboard/links/[id]";
  return "/other";
}

// ---- Talking to gtag.js -----------------------------------------------------------

// true only after the visitor accepted and gtag was set up with an id.
let active = false;
let configured = false;

function gtag() {
  // gtag.js expects the real `arguments` object in dataLayer, not an array.
  window.dataLayer.push(arguments);
}

// Called once the visitor accepts. The script tag itself is added by
// components/ConsentBanner.jsx with next/script; commands queued here run
// when it arrives. Returns true if analytics is now on.
export function grantAnalytics(gaId) {
  if (!gaId || typeof window === "undefined") return false;
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || gtag;
  window[`ga-disable-${gaId}`] = false;

  if (!configured) {
    // Consent Mode v2: start with everything denied, before anything else.
    window.gtag("consent", "default", {
      analytics_storage: "denied",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
  }
  // Only analytics is allowed; the three ad settings stay denied.
  window.gtag("consent", "update", { analytics_storage: "granted" });
  if (!configured) {
    window.gtag("js", new Date());
    // Set the cleaned page address BEFORE config and before any event.
    // Otherwise gtag.js would fall back to the full browser address (with
    // the "?" part and link ids) and the full referrer for the first event.
    setPageFields(window.location?.pathname);
    // We send page views ourselves (sendPageView) with cleaned addresses.
    window.gtag("config", gaId, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
    configured = true;
  }
  active = true;
  return true;
}

// Called when the visitor rejects (also after accepting earlier).
export function denyAnalytics(gaId) {
  active = false;
  if (typeof window === "undefined") return;
  if (typeof window.gtag === "function") window.gtag("consent", "update", { analytics_storage: "denied" });
  // Google's own switch that stops gtag.js sending anything for this id.
  if (gaId) window[`ga-disable-${gaId}`] = true;
  deleteGaCookies();
}

export function isTracking() {
  // A page's own effects can run before the banner's (React runs child
  // effects first), so switch on here too if the saved answer is "Accept".
  if (!active && typeof window !== "undefined" && parseConsent(readConsentRaw())?.analytics === true) {
    grantAnalytics(gaMeasurementId());
  }
  return active && typeof globalThis.window?.gtag === "function";
}

// Our own admin page counts a few actions too, without Google:
// components/SiteTracker.jsx listens for this event and applies its own rules
// (nothing after Reject). Logins, sign-ups and plan changes are not in the
// list because the activity log (lib/audit.js) already has them.
export const ACTION_EVENT = "cometurl:action";
const OWN_ACTIONS = new Set(["url_shortened", "qr_download", "link_copied", "upgrade_cta_click"]);

function announceAction(event) {
  if (!OWN_ACTIONS.has(event.name)) return;
  globalThis.window?.dispatchEvent(new CustomEvent(ACTION_EVENT, { detail: event }));
}

// Sends one allowed event to Google Analytics. Does nothing (returns false) without consent,
// without an id, or for an event that is not in EVENTS.
export function track(name, params) {
  const event = cleanEvent(name, params);
  if (!event) return false;
  announceAction(event);
  if (!isTracking()) return false;
  window.gtag("event", event.name, event.params);
  return true;
}

// One page view with the cleaned address (no query string, no codes).
export function sendPageView(pathname) {
  if (!isTracking()) return false;
  setPageFields(pathname);
  window.gtag("event", "page_view");
  return true;
}

// Tells gtag.js which (cleaned) page we are on. Every later event uses these
// values instead of the real browser address and referrer.
function setPageFields(pathname) {
  const path = cleanPath(pathname);
  window.gtag("set", {
    page_location: `${window.location.origin}${path}`,
    // Titles of private pages could name a link, so those get a plain title.
    page_title: path === "/other" || path.includes("[id]") ? "CometURL" : document.title,
    // Only the other site's domain, never the full page it came from.
    page_referrer: referrerOrigin(),
  });
}

function referrerOrigin() {
  try {
    return document.referrer ? new URL(document.referrer).origin : "";
  } catch {
    return "";
  }
}

// Deletes Google Analytics cookies (_ga, _ga_XXXX, _gid). They may have been
// set on this host or a parent domain, so we try each one.
function deleteGaCookies() {
  if (typeof document === "undefined") return;
  const names = document.cookie
    .split(";")
    .map((part) => part.split("=")[0].trim())
    .filter((name) => /^_ga($|_)|^_gid$/.test(name));
  const parts = window.location.hostname.split(".");
  const domains = parts.map((_, index) => parts.slice(index).join("."));
  for (const name of names) {
    const expire = `${name}=; Max-Age=0; path=/`;
    document.cookie = expire;
    for (const domain of domains) document.cookie = `${expire}; domain=.${domain}`;
  }
}
