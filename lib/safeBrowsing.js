import { createHash } from "node:crypto";
import { getEnv } from "@/lib/env";
import { getRedis } from "@/lib/redis";

// Blocks malicious destinations (board task CMT-52, PRD FR-13, test T14).
//
// Every new or edited long URL goes through checkUrlSafety() before it is saved:
//   1. Local blocklist: other URL shorteners. A short link to another short link
//      hides the real destination twice (chain redirects), so we refuse it.
//   2. Redis cache: safe:{SHA-256 of the URL}, kept up to 6 hours, so the same
//      URL doesn't cost another Google call again and again.
//   3. Google Web Risk Lookup API (uris.search). We moved here from the Safe
//      Browsing API in December 2026: Safe Browsing is for non-commercial use
//      only, and CometURL has paid plans. One call checks one URL. The first
//      100,000 calls a month are free, then Google charges per 1,000 calls.
//
// Result: "safe", "unsafe" or "unchecked" (the Link model's safetyStatus values).
//   unsafe     the route answers 422 "This URL is flagged as unsafe"
//   unchecked  Google could not be asked (no key, down, slow): the link is saved
//              anyway (PRD FR-13) and the scheduled job re-checks it later.
//
// Every call to Google is also counted per month (the re-check job stops
// re-checking "safe" links near the free limit, lib/safetyRecheck.js) and
// remembered as "ok" or "failed" (shown by /api/health).

export const UNSAFE_URL_MESSAGE = "This URL is flagged as unsafe"; // same text as the forms (CMT-50)

const SAFE_CACHE_SECONDS = 6 * 60 * 60; // 6 hours (PRD FR-13)
const GOOGLE_TIMEOUT_MS = 3000; // don't make the user wait long if Google is slow
const LOOKUP_URL = "https://webrisk.googleapis.com/v1/uris:search";
// The Web Risk lists we ask about, all in one call. Web Risk has no
// "potentially harmful application" list (Safe Browsing v4 had one).
const THREAT_TYPES = ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE"];

// Other URL shorteners (team decision, 19 Nov). A subdomain counts too:
// "www.bit.ly" and "m.bit.ly" are blocked like "bit.ly".
export const BLOCKED_DOMAINS = [
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "goo.gl",
  "ow.ly",
  "is.gd",
  "buff.ly",
  "rebrand.ly",
  "cutt.ly",
  "shorturl.at",
  // Added in the security review (CMT-69): more public shorteners and redirectors.
  "bitly.com",
  "bit.do",
  "rb.gy",
  "tiny.cc",
  "tiny.one",
  "t.ly",
  "v.gd",
  "s.id",
  "bl.ink",
  "short.io",
  "shorte.st",
  "adf.ly",
  "lnkd.in",
  "cli.gs",
  "x.co",
  "tr.im",
  "clck.ru",
  "u.to",
  "qr.ae",
  "soo.gd",
  "urlz.fr",
  "gg.gg",
  "shrtco.de",
  "1url.com",
];

// Our own domain is blocked as well, subdomains included (validators.js already
// refuses the exact same host).
function blockedDomains() {
  const ownHost = new URL(getEnv().NEXT_PUBLIC_BASE_URL).hostname;
  return [...BLOCKED_DOMAINS, ownHost];
}

export function isBlockedDomain(url) {
  // "BIT.LY." and "bit.ly" are the same host: lower-case, drop a trailing dot.
  const host = new URL(url).hostname.toLowerCase().replace(/\.$/, "");
  return blockedDomains().some((domain) => host === domain || host.endsWith(`.${domain}`));
}

function cacheKey(url, prefix) {
  return `${prefix}safe:${createHash("sha256").update(url).digest("hex")}`;
}

// Redis is only a cache here: if it fails we just ask Google (or save as unchecked).
async function readCache(key) {
  try {
    const value = await getRedis().get(key);
    return value === "safe" || value === "unsafe" ? value : null;
  } catch (error) {
    console.warn(`[safe-browsing] cache read failed: ${error?.message ?? error}`);
    return null;
  }
}

async function writeCache(key, status, seconds) {
  try {
    await getRedis().set(key, status, { ex: seconds });
  } catch (error) {
    console.warn(`[safe-browsing] cache write failed: ${error?.message ?? error}`);
  }
}

// How long an "unsafe" answer may be cached. Web Risk says a hit must not be
// cached past its expireTime, so: until expireTime, and never more than 6 hours.
// 0 (don't cache) when the time is missing or already over.
function unsafeCacheSeconds(expireTime) {
  const seconds = Math.floor((Date.parse(expireTime) - Date.now()) / 1000);
  return seconds > 0 ? Math.min(seconds, SAFE_CACHE_SECONDS) : 0;
}

// Asks Google about one URL. Returns { status: "safe" | "unsafe", cacheSeconds },
// or null when Google could not answer (network error, timeout, bad key,
// billing off, quota used up…).
async function askGoogle(url, apiKey) {
  // GET .../uris:search?uri=...&threatTypes=MALWARE&threatTypes=...&key=...
  // URLSearchParams percent-encodes the URL for us.
  const params = new URLSearchParams({ uri: url });
  for (const type of THREAT_TYPES) params.append("threatTypes", type);
  params.set("key", apiKey);

  try {
    const res = await fetch(`${LOOKUP_URL}?${params}`, { signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS) });
    if (!res.ok) {
      console.warn(`[safe-browsing] Google answered ${res.status}, saving as unchecked`);
      return null;
    }
    // Google sends {} for a clean URL, and { threat: { threatTypes, expireTime } } for a listed one.
    const body = await res.json();
    if (!body?.threat) return { status: "safe", cacheSeconds: SAFE_CACHE_SECONDS };
    return { status: "unsafe", cacheSeconds: unsafeCacheSeconds(body.threat.expireTime) };
  } catch (error) {
    console.warn(`[safe-browsing] Google not reachable, saving as unchecked: ${error?.message ?? error}`);
    return null;
  }
}

// ---- Call records -------------------------------------------------------------
//   webrisk:calls:{YYYY-MM}  calls sent to Google in that month (UTC). Read by the
//                            re-check job's monthly cap. Deletes itself after 40 days.
//   webrisk:last             "ok" or "failed": did the last call work? Read by /api/health.
// Every call we send is counted, even one that failed: we can't be sure Google
// doesn't charge for it, so counting too many is the safe side.

const CALLS_KEY_SECONDS = 40 * 24 * 60 * 60;
const callsKey = (date, prefix) => `${prefix}webrisk:calls:${date.toISOString().slice(0, 7)}`;
const lastCallKey = (prefix) => `${prefix}webrisk:last`;

// Best effort, like the cache: a Redis problem must not stop a link being saved.
async function recordCall(ok, prefix) {
  try {
    const key = callsKey(new Date(), prefix);
    // One HTTP request to Upstash for all three commands.
    const pipeline = getRedis().pipeline();
    pipeline.incr(key);
    pipeline.expire(key, CALLS_KEY_SECONDS);
    pipeline.set(lastCallKey(prefix), ok ? "ok" : "failed");
    await pipeline.exec();
  } catch (error) {
    console.warn(`[safe-browsing] call record failed: ${error?.message ?? error}`);
  }
}

// Calls sent to Google in the month of `now` (UTC). Throws if Redis can't be read.
export async function googleCallsThisMonth({ now = new Date(), prefix = "" } = {}) {
  return Number((await getRedis().get(callsKey(now, prefix))) ?? 0);
}

// true when the last call to Google failed (wrong key, billing off, Google down…).
// false when it worked or nothing was asked yet. Throws if Redis can't be read.
export async function lastGoogleCallFailed({ prefix = "" } = {}) {
  return (await getRedis().get(lastCallKey(prefix))) === "failed";
}

// Returns "safe", "unsafe" or "unchecked". Never throws, so a Web Risk
// problem can never stop people from creating links.
// `apiKey` and `prefix` are only for tests (a fake key, own Redis keys).
export async function checkUrlSafety(url, { apiKey = getEnv().GOOGLE_WEB_RISK_API_KEY, prefix = "" } = {}) {
  if (isBlockedDomain(url)) return "unsafe";

  // No key yet (e.g. a teammate's laptop): same as Google being down.
  // On a production build (the live site) that is a setup mistake, so say it
  // loudly in the server log every time. `next dev` and tests stay quiet.
  if (!apiKey) {
    if (process.env.NODE_ENV === "production") {
      console.error("[safe-browsing] GOOGLE_WEB_RISK_API_KEY is not set: link saved as unchecked, unsafe links are NOT blocked");
    }
    return "unchecked";
  }

  const key = cacheKey(url, prefix);
  const cached = await readCache(key);
  if (cached) return cached;

  const answer = await askGoogle(url, apiKey);
  await recordCall(Boolean(answer), prefix);
  if (!answer) return "unchecked"; // not cached, so the next try asks Google again
  if (answer.cacheSeconds > 0) await writeCache(key, answer.status, answer.cacheSeconds);
  return answer.status;
}
