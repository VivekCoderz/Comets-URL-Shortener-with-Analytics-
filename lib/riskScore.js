import { normalizeHost } from "@/lib/urlRules";

// Link Guardian: a risk score (0–100) for a destination URL, with reasons a
// person can read ("Mentions 'paypal' but the site isn't paypal.com").
//
// Only looks at the URL text. It never opens the destination: visiting a
// possibly malicious page from our server would be a risk of its own.
//
// The score is a WARNING for the link owner, not a block. Weak signals (a .xyz
// domain, a long URL) never stop a link; only the safety check (a site on
// Cloudflare's malware/phishing list) blocks one, in lib/safeBrowsing.js. "unsafe" is passed
// in here and always gives 100.

export const RISK_LEVELS = { low: 0, medium: 25, high: 60 };

// Brands often imitated in phishing, with their real domains.
const BRANDS = {
  paypal: ["paypal.com"],
  google: ["google.com", "google.co.in", "youtube.com", "goo.gl"],
  apple: ["apple.com", "icloud.com"],
  icloud: ["icloud.com", "apple.com"],
  microsoft: ["microsoft.com", "live.com", "office.com", "outlook.com"],
  outlook: ["outlook.com", "live.com", "microsoft.com"],
  amazon: ["amazon.com", "amazon.in"],
  facebook: ["facebook.com", "fb.com"],
  instagram: ["instagram.com"],
  whatsapp: ["whatsapp.com", "whatsapp.net"],
  netflix: ["netflix.com"],
  linkedin: ["linkedin.com"],
  paytm: ["paytm.com", "paytm.in"],
  phonepe: ["phonepe.com"],
  sbi: ["sbi.co.in", "onlinesbi.sbi", "sbi.bank.in"],
  hdfc: ["hdfcbank.com", "hdfc.com"],
  icici: ["icicibank.com"],
  binance: ["binance.com"],
  metamask: ["metamask.io"],
};

// Words phishing pages put in the address to look official.
const LURE_WORDS = ["login", "signin", "verify", "verification", "account", "secure", "update", "wallet", "kyc", "otp", "password", "banking", "unlock", "suspended", "reward", "gift", "free-money", "claim"];

// Top-level domains with a lot of abuse, or that look like file names.
const RISKY_TLDS = ["zip", "mov", "xyz", "top", "tk", "ml", "ga", "cf", "gq", "icu", "click", "work", "rest", "country", "loan", "buzz", "cam", "monster", "quest", "sbs"];

const DOWNLOAD_EXTENSIONS = ["exe", "apk", "msi", "scr", "bat", "cmd", "dmg", "pkg", "jar", "vbs", "ps1"];

// Second-level parts that belong to the country code (example.co.in → example).
const MULTI_PART_SUFFIXES = ["co.in", "org.in", "net.in", "ac.in", "gov.in", "co.uk", "org.uk", "ac.uk", "com.au", "co.jp", "com.br", "co.za", "bank.in"];

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

// "login.secure.paypal.com.evil.xyz" → "evil.xyz"
export function registrableDomain(host) {
  const labels = host.split(".");
  if (labels.length <= 2) return host;
  const lastTwo = labels.slice(-2).join(".");
  return MULTI_PART_SUFFIXES.includes(lastTwo) ? labels.slice(-3).join(".") : lastTwo;
}

function levelFor(score) {
  if (score >= RISK_LEVELS.high) return "high";
  if (score >= RISK_LEVELS.medium) return "medium";
  return "low";
}

// → { score, level: "low" | "medium" | "high", reasons: [{ code, text, points }] }
export function scoreUrl(rawUrl, { safetyStatus } = {}) {
  const reasons = [];
  const add = (code, points, text) => reasons.push({ code, points, text });

  if (safetyStatus === "unsafe") {
    add("SAFE_BROWSING", 100, "The safety check lists this site as malware or phishing");
  }

  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    return { score: 100, level: "high", reasons: [{ code: "INVALID", points: 100, text: "Not a valid web address" }] };
  }

  const host = normalizeHost(url.hostname);
  const domain = registrableDomain(host);
  const tld = host.split(".").pop();
  const full = decodeSafely(url.href).toLowerCase();

  if (url.protocol === "http:") add("NO_HTTPS", 10, "Not encrypted (http instead of https)");
  if (IPV4.test(host) || host.includes(":")) add("IP_HOST", 30, "Uses a raw IP address instead of a domain name");
  if (host.split(".").some((label) => label.startsWith("xn--"))) {
    add("PUNYCODE", 25, "Uses look-alike international characters in the domain (punycode)");
  }
  if (url.port && !["80", "443"].includes(url.port)) add("ODD_PORT", 10, `Uses an unusual port (${url.port})`);
  if (RISKY_TLDS.includes(tld)) add("RISKY_TLD", 15, `The .${tld} ending is often used for spam and phishing`);

  // Brand named in the address, but the site isn't the brand's.
  for (const [brand, official] of Object.entries(BRANDS)) {
    if (!host.includes(brand)) continue;
    if (!official.some((real) => domain === real || host === real || host.endsWith(`.${real}`))) {
      add("BRAND_IMPERSONATION", 35, `Mentions “${brand}” but the site is ${domain}, not ${official[0]}`);
      break;
    }
  }

  const lures = LURE_WORDS.filter((word) => full.includes(word));
  if (lures.length > 0) {
    add("LURE_WORDS", Math.min(20, lures.length * 8), `Contains words common in phishing: ${lures.slice(0, 3).join(", ")}`);
  }

  const subdomains = host.split(".").length - domain.split(".").length;
  if (subdomains >= 3) add("MANY_SUBDOMAINS", 10, `Has ${subdomains} levels of subdomains`);
  if ((domain.split(".")[0].match(/-/g) ?? []).length >= 3) add("HYPHENS", 10, "Domain name has many hyphens");

  // ?url=https://… or ?redirect=…: the page may forward visitors elsewhere.
  for (const [key, value] of url.searchParams) {
    if (/^https?:\/\//i.test(decodeSafely(value))) {
      add("NESTED_URL", 15, `Passes another web address in “${key}”, which can hide where you end up`);
      break;
    }
  }

  const extension = url.pathname.split(".").pop()?.toLowerCase();
  if (url.pathname.includes(".") && DOWNLOAD_EXTENSIONS.includes(extension)) {
    add("DOWNLOAD", 20, `Downloads a program file (.${extension})`);
  }
  if ((url.href.match(/%[0-9a-f]{2}/gi) ?? []).length > 10) add("ENCODED", 10, "Heavily encoded address (hides what it says)");
  if (url.href.length > 200) add("LONG", 5, "Very long address");

  const score = Math.min(100, reasons.reduce((sum, reason) => sum + reason.points, 0));
  return { score, level: levelFor(score), reasons };
}

function decodeSafely(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

// The shape saved on the Link document (models/Link.js → risk).
export function riskFields(url, safetyStatus) {
  const { score, level, reasons } = scoreUrl(url, { safetyStatus });
  return { score, level, reasons: reasons.map(({ code, text }) => ({ code, text })), checkedAt: new Date() };
}
