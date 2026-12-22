import { referrerDomain } from "@/lib/enrich";

// Turns "where did this visitor come from" into one readable name for the
// admin page: "Instagram", "LinkedIn", "Google", "example.com" or "Direct".

export const DIRECT = "Direct";

// First match wins. Tested against the referrer's domain, and against
// utm_source ("ig", "linkedin"…) when the link had one.
const SOURCES = [
  ["Instagram", /(^|\.)instagram\.com$|^com\.instagram\.android$/, /^(ig|insta|instagram)/],
  ["LinkedIn", /(^|\.)linkedin\.com$|^lnkd\.in$|^com\.linkedin\.android$/, /^linkedin/],
  ["WhatsApp", /(^|\.)(whatsapp\.com|wa\.me)$|^com\.whatsapp/, /^(wa|whatsapp)$/],
  ["Facebook", /(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$|^com\.facebook\./, /^(fb|facebook)/],
  ["YouTube", /(^|\.)(youtube\.com|youtu\.be)$|^com\.google\.android\.youtube$/, /^(yt|youtube)/],
  ["X (Twitter)", /^(t\.co|x\.com)$|(^|\.)twitter\.com$|^com\.twitter\.android$/, /^(x|twitter)$/],
  ["Threads", /(^|\.)threads\.(net|com)$/, /^threads/],
  ["Telegram", /^(t\.me|web\.telegram\.org)$|^org\.telegram\./, /^telegram/],
  ["Reddit", /(^|\.)reddit\.com$|^com\.reddit\./, /^reddit/],
  ["Pinterest", /(^|\.)(pinterest\.[a-z.]+|pin\.it)$/, /^pinterest/],
  ["Email", /^(mail\.google\.com|mail\.yahoo\.com|com\.google\.android\.gm)$|^outlook\./, /^(e-?mail|newsletter)/],
  ["Gemini", /^gemini\.google\.com$/, /^gemini/],
  ["Google", /(^|\.)google\.(com|co)?(\.?[a-z]{2})?$|^com\.google\.android\.googlequicksearchbox$/, /^google/],
  ["Bing", /(^|\.)bing\.com$/, /^bing/],
  ["DuckDuckGo", /(^|\.)duckduckgo\.com$/, /^duckduckgo/],
  ["Yahoo", /(^|\.)search\.yahoo\.com$/, /^yahoo/],
  ["ChatGPT", /(^|\.)(chatgpt\.com|chat\.openai\.com)$/, /^chatgpt/],
  ["Perplexity", /(^|\.)perplexity\.ai$/, /^perplexity/],
  ["Claude", /(^|\.)claude\.ai$/, /^claude/],
  ["GitHub", /(^|\.)github\.com$/, /^github/],
];

// Apps that open links in their own browser often send no referrer, but name
// themselves in the user-agent.
const IN_APP = [
  ["Instagram", /\bInstagram\b/],
  ["LinkedIn", /LinkedInApp/i],
  ["Facebook", /\bFBA[NV]\b/],
];

// The name for one referrer domain, e.g. "l.instagram.com" → "Instagram".
export function sourceFromDomain(domain) {
  if (!domain) return DIRECT;
  return SOURCES.find(([, pattern]) => pattern.test(domain))?.[0] ?? domain;
}

// Letters, digits and simple punctuation only: these come from the address
// bar, so anyone can put anything in them.
export function cleanTag(value, max = 60) {
  const text = String(value ?? "").replace(/[^\p{L}\p{N} ._-]/gu, "").trim().slice(0, max);
  return text || null;
}

// The source of a visit, or null when this page view doesn't say (a click
// inside our own site, or coming back from Google's sign-in page).
//   ownHosts  our own host names, e.g. ["cometurl.vercel.app"]
export function detectSource({ referrer, utmSource, userAgent, ownHosts = [] }) {
  const tag = cleanTag(utmSource)?.toLowerCase();
  if (tag) return SOURCES.find(([, , pattern]) => pattern.test(tag))?.[0] ?? tag;

  const domain = referrerDomain(referrer);
  if (domain && domain !== "accounts.google.com" && !ownHosts.includes(domain)) return sourceFromDomain(domain);
  if (domain) return null;
  return IN_APP.find(([, pattern]) => pattern.test(userAgent ?? ""))?.[0] ?? null;
}
