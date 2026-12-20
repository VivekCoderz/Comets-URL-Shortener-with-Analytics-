import { z } from "zod";
import { mainHost, stripPort } from "@/lib/hosts";
import { DomainModel } from "@/models/Domain";

// Custom domains: a user's own short domain, e.g. go.brand.com/fest
// (models/Domain.js, lib/vercelDomains.js, app/api/domains).
// Rules:
//   • Pro and Business only (plans.js customDomains), at most that many per account.
//   • A domain belongs to one account (unique hostname).
//   • Codes stay unique across every domain: /fest is one link. On a custom
//     host only the domain owner's links open; anything else is "not found".
//   • The link still opens on the main site too, so nothing breaks if the
//     owner's DNS goes wrong or the domain is removed.

// One DNS label: letters, digits and "-", not at the start or end, 1–63 long.
const LABEL = "[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?";
// At least two labels, and the last one (the TLD) has letters, e.g. go.brand.com.
const HOSTNAME = new RegExp(`^(?:${LABEL}\\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$`);

export { isMainHost, mainHost } from "@/lib/hosts";

// Hosts that are ours or Vercel's: never someone's custom domain.
const BLOCKED_SUFFIXES = ["vercel.app", "vercel.sh", "vercel.com", "vercel-dns.com", "now.sh", "localhost"];

// What the owner types: "go.brand.com". Pasting "https://go.brand.com/" works too.
export const hostnameSchema = z
  .string({ error: "Enter a domain, e.g. go.yourbrand.com" })
  .trim()
  .toLowerCase()
  .transform((value) => value.replace(/^https?:\/\//, "").replace(/\/+$/, ""))
  .pipe(
    z
      .string()
      .min(1, "Enter a domain, e.g. go.yourbrand.com")
      .max(253, "This domain is too long")
      .regex(HOSTNAME, "Enter just the domain, e.g. go.yourbrand.com (no https:// or path)")
      .refine(
        (name) => name !== stripPort(mainHost()) && !BLOCKED_SUFFIXES.some((s) => name === s || name.endsWith(`.${s}`)),
        "This domain can't be used. Use a domain you own, e.g. go.yourbrand.com",
      ),
  );

export const addDomainSchema = z.object({ hostname: hostnameSchema });

// What the browser gets for one domain.
export function publicDomain(domain) {
  return {
    id: String(domain._id),
    hostname: domain.hostname,
    status: domain.status,
    verification: (domain.verification ?? []).map(({ type, domain: name, value }) => ({ type, domain: name, value })),
    dnsRecord: domain.dnsRecord?.type
      ? { type: domain.dnsRecord.type, name: domain.dnsRecord.name, value: domain.dnsRecord.value }
      : null,
    lastCheckedAt: domain.lastCheckedAt ?? null,
    createdAt: domain.createdAt,
  };
}

// ---- Which account owns a custom host (used on every redirect there) ----------

// A small per-server cache: the redirect must not ask MongoDB on every click.
// A removed domain keeps working here for at most a minute.
const OWNER_TTL_MS = 60_000;
const ownerCache = new Map(); // hostname → { userId | null, until }

// The user id (string) that owns this ACTIVE custom domain, or null.
export async function customDomainOwner(host, now = Date.now()) {
  const hostname = stripPort(host);
  const cached = ownerCache.get(hostname);
  if (cached && cached.until > now) return cached.userId;

  const domain = await DomainModel.findOne({ hostname, status: "active" }).select("userId").lean();
  const userId = domain ? String(domain.userId) : null;
  if (ownerCache.size > 1000) ownerCache.clear(); // keep memory bounded
  ownerCache.set(hostname, { userId, until: now + OWNER_TTL_MS });
  return userId;
}

export function forgetDomainOwner(hostname) {
  ownerCache.delete(stripPort(hostname));
}
