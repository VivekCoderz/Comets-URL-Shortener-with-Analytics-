// UTM builder for the "Create a short link" form and the /utm-link-builder
// page. No server-only code, so the browser can import it. UTM tags tell
// Google Analytics (or any tool on the destination site) where a visitor
// came from.

// The five standard UTM tags. The dashboard form only fills the first three;
// empty fields are skipped, so term and content change nothing there.
export const UTM_FIELDS = ["source", "medium", "campaign", "term", "content"];

// Quick picks for the common places students share links.
export const UTM_PRESETS = {
  Instagram: { source: "instagram", medium: "social" },
  WhatsApp: { source: "whatsapp", medium: "chat" },
  LinkedIn: { source: "linkedin", medium: "social" },
  Email: { source: "newsletter", medium: "email" },
  Poster: { source: "poster", medium: "qr" },
};

// "Geeta Fest 2026" → "geeta-fest-2026" (what analytics tools expect).
export function utmValue(text) {
  return String(text ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
}

// addUtm("https://x.com/a?id=1", { source: "Instagram", campaign: "Fest" })
//   → "https://x.com/a?id=1&utm_source=instagram&utm_campaign=fest"
// Empty fields are left out; existing utm_ values are replaced, other query
// parameters and the #fragment are kept.
export function addUtm(url, tags) {
  const parsed = new URL(url);
  for (const field of UTM_FIELDS) {
    const value = utmValue(tags?.[field]);
    if (value) parsed.searchParams.set(`utm_${field}`, value);
  }
  return parsed.toString();
}

// For the /utm-link-builder page: the tagged URL, or null while the address
// is not a full http(s) link yet (the page shows a hint instead of crashing).
//   buildUtmUrl("example.com", …)        → null ("https://" is missing)
//   buildUtmUrl("https://example.com", { source: "instagram" })
//     → "https://example.com/?utm_source=instagram"
export function buildUtmUrl(url, tags) {
  let parsed;
  try {
    parsed = new URL(String(url ?? "").trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  return addUtm(parsed.toString(), tags);
}
