// UTM builder for the "Create a short link" form. No server-only code, so the
// browser form can import it. UTM tags tell Google Analytics (or any tool on
// the destination site) where a visitor came from.

export const UTM_FIELDS = ["source", "medium", "campaign"];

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
