import { getEnv } from "@/lib/env";

// The full short link people share, e.g. https://cometurl.vercel.app/geeta-fest,
// or https://go.brand.com/geeta-fest when the link uses a custom domain.
export function shortUrlFor(code, domain = null) {
  if (domain) return `https://${domain}/${code}`;
  return `${getEnv().NEXT_PUBLIC_BASE_URL.replace(/\/$/, "")}/${code}`;
}

// What we send to the browser for one link.
// Shared by the list route (GET) and the create route (POST, CMT-12),
// so both return links in the same shape. Never includes the password hash:
// only hasPassword (CMT-44), which needs the query to `.select("+passwordHash")`
// (the hash is hidden by default), otherwise it is always false.
export function publicLink(link) {
  return {
    id: String(link._id),
    code: link.code,
    shortUrl: shortUrlFor(link.code, link.domain),
    // Custom domain (lib/domains.js), null = the main site.
    domain: link.domain ?? null,
    longUrl: link.longUrl,
    title: link.title ?? null,
    isCustomAlias: link.isCustomAlias,
    isActive: link.isActive,
    expiresAt: link.expiresAt ?? null,
    maxClicks: link.maxClicks ?? null,
    totalClicks: link.totalClicks ?? 0,
    hasPassword: Boolean(link.passwordHash),
    // Safe Browsing result for the table badge (CMT-50): safe | unsafe | unchecked.
    safetyStatus: link.safetyStatus ?? "unchecked",
    // Link Guardian score (null for links made before it existed).
    risk: link.risk?.level
      ? { score: link.risk.score, level: link.risk.level, reasons: (link.risk.reasons ?? []).map(({ code, text }) => ({ code, text })) }
      : null,
    reportCount: link.reportCount ?? 0,
    // Tags (My links filter). Links made before tags existed have none.
    tags: link.tags ? [...link.tags] : [],
    createdAt: link.createdAt,
  };
}

// "https://cometurl.vercel.app/Fest-2026?x=1" → "fest-2026"; "fest-2026" → "fest-2026"
export function codeFromInput(input) {
  let value = input.trim();
  try {
    value = new URL(value.includes("://") ? value : `https://x/${value}`).pathname;
  } catch {
    // not a URL: use the text as it is
  }
  return value.split("/").filter(Boolean).pop()?.toLowerCase() ?? "";
}
