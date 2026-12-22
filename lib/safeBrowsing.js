import { getEnv } from "@/lib/env";
import { getRedis } from "@/lib/redis";

// Blocks malicious destinations (board task CMT-52, PRD FR-13, test T14).
//
// Every new or edited long URL goes through checkUrlSafety() before it is saved:
//   1. Local blocklist: other URL shorteners. A short link to another short link
//      hides the real destination twice (chain redirects), so we refuse it.
//   2. Redis cache: safe:host:{domain}, kept for 6 hours, so the same domain
//      doesn't cost another lookup again and again.
//   3. Cloudflare's malware and phishing filter (the free 1.1.1.2 "Families" DNS
//      resolver). We ask it for the domain's address over HTTPS. A domain on
//      Cloudflare's list gets the answer 0.0.0.0 instead of its real address.
//
// Why Cloudflare (team decision, 22 Dec 2026): it needs no key and no billing.
// Google Web Risk needs a card on file, and Google Safe Browsing is for
// non-commercial use only, while CometURL has paid plans.
// The limit: DNS knows only domains, not pages. One bad page on a good site
// (say, a phishing form on a big hosting site) is NOT caught here. The risk
// score (lib/riskScore.js) and visitor reports are the help for those.
// Only the domain is sent to Cloudflare, never the full URL.
//
// Result: "safe", "unsafe" or "unchecked" (the Link model's safetyStatus values).
//   unsafe     the route answers 422 "This URL is flagged as unsafe"
//   unchecked  Cloudflare could not be asked (down, slow): the link is saved
//              anyway (PRD FR-13) and the scheduled job re-checks it later.
//
// The last lookup is remembered as "ok" or "failed" (shown by /api/health).
// The file keeps its old name so the imports across the app stay the same.

export const UNSAFE_URL_MESSAGE = "This URL is flagged as unsafe"; // same text as the forms (CMT-50)

const CACHE_SECONDS = 6 * 60 * 60; // 6 hours (PRD FR-13)
const LOOKUP_TIMEOUT_MS = 3000; // don't make the user wait long if Cloudflare is slow
const LOOKUP_URL = "https://security.cloudflare-dns.com/dns-query";
const BLOCKED_ADDRESS = "0.0.0.0"; // Cloudflare's answer for a domain on its list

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

// "BIT.LY." and "bit.ly" are the same host: lower-case, drop a trailing dot.
function hostOf(url) {
  return new URL(url).hostname.toLowerCase().replace(/\.$/, "");
}

export function isBlockedDomain(url) {
  const host = hostOf(url);
  return blockedDomains().some((domain) => host === domain || host.endsWith(`.${domain}`));
}

// DNS allows 1-63 characters between two dots and 253 in total. A longer name
// can't exist, so nobody can open it and no list can contain it.
function canExistInDns(host) {
  return host.length <= 253 && host.split(".").every((label) => label.length >= 1 && label.length <= 63);
}

const cacheKey = (host, prefix) => `${prefix}safe:host:${host}`;

// Redis is only a cache here: if it fails we just ask Cloudflare (or save as unchecked).
async function readCache(key) {
  try {
    const value = await getRedis().get(key);
    return value === "safe" || value === "unsafe" ? value : null;
  } catch (error) {
    console.warn(`[safe-browsing] cache read failed: ${error?.message ?? error}`);
    return null;
  }
}

async function writeCache(key, status) {
  try {
    await getRedis().set(key, status, { ex: CACHE_SECONDS });
  } catch (error) {
    console.warn(`[safe-browsing] cache write failed: ${error?.message ?? error}`);
  }
}

// Asks Cloudflare about one domain. Returns "safe" or "unsafe", or null when
// Cloudflare could not answer (network error, timeout, too many requests…).
async function askCloudflare(host) {
  // GET .../dns-query?name=example.com&type=A, answered as JSON:
  //   { "Status": 0, "Answer": [{ "type": 1, "data": "93.184.216.34" }] }
  const params = new URLSearchParams({ name: host, type: "A" });
  try {
    const res = await fetch(`${LOOKUP_URL}?${params}`, {
      headers: { accept: "application/dns-json" },
      signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS),
    });
    if (!res.ok) {
      console.warn(`[safe-browsing] Cloudflare answered ${res.status}, saving as unchecked`);
      return null;
    }
    const body = await res.json();
    // Status is the DNS result: 0 = found, 3 = no such domain, 2 = the domain's
    // own DNS is broken. In all three Cloudflare did look at its list, and a
    // listed domain gets 0.0.0.0. Anything else is not a real answer.
    if (![0, 2, 3].includes(body?.Status)) {
      console.warn(`[safe-browsing] Cloudflare gave DNS status ${body?.Status}, saving as unchecked`);
      return null;
    }
    const blocked = (body.Answer ?? []).some((record) => record.data === BLOCKED_ADDRESS);
    return blocked ? "unsafe" : "safe";
  } catch (error) {
    console.warn(`[safe-browsing] Cloudflare not reachable, saving as unchecked: ${error?.message ?? error}`);
    return null;
  }
}

// "ok" or "failed": did the last lookup work? Read by /api/health.
const lastLookupKey = (prefix) => `${prefix}linkcheck:last`;

// Best effort, like the cache: a Redis problem must not stop a link being saved.
async function recordLookup(ok, prefix) {
  try {
    await getRedis().set(lastLookupKey(prefix), ok ? "ok" : "failed");
  } catch (error) {
    console.warn(`[safe-browsing] lookup record failed: ${error?.message ?? error}`);
  }
}

// true when the last lookup failed. false when it worked or nothing was asked
// yet. Throws if Redis can't be read.
export async function lastLookupFailed({ prefix = "" } = {}) {
  return (await getRedis().get(lastLookupKey(prefix))) === "failed";
}

// Returns "safe", "unsafe" or "unchecked". Never throws, so a Cloudflare
// problem can never stop people from creating links.
// `prefix` is only for tests (own Redis keys).
export async function checkUrlSafety(url, { prefix = "" } = {}) {
  if (isBlockedDomain(url)) return "unsafe";

  const host = hostOf(url);
  // Cloudflare refuses such a name with an error. Without this line the link
  // would stay "unchecked" and be asked again every minute, forever.
  if (!canExistInDns(host)) return "safe";

  const key = cacheKey(host, prefix);
  const cached = await readCache(key);
  if (cached) return cached;

  const answer = await askCloudflare(host);
  await recordLookup(Boolean(answer), prefix);
  if (!answer) return "unchecked"; // not cached, so the next try asks again
  await writeCache(key, answer);
  return answer;
}
