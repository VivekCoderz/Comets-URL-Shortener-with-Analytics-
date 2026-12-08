// Tiny inline markup for blog text, so posts can be plain JS data.
//
//   "Read [our pricing](/pricing) first"  → text + an internal link
//   "Add `utm_source` to the URL"          → text + inline code
//
// We never turn text into HTML (no dangerouslySetInnerHTML). The parser only
// splits a string into pieces, and components/blog/RichText.jsx renders each
// piece as a React element, so React escapes everything for us.
// No server-only code here, so tests and any component can import it.

// Either [label](href) or `code`.
const TOKEN = /\[([^\]\n]+)\]\(([^)\s]+)\)|`([^`\n]+)`/g;

// Which link targets are allowed:
//   "/pricing", "/blog/x#y"   internal paths (but not "//evil.com", which is
//                             another site, and no backslashes, which some
//                             browsers treat like "/")
//   "#section"                 a heading on the same page
//   "https://…"                other sites, https only
// Everything else (javascript:, data:, http:, mailto:, …) is refused.
export function isSafeHref(href) {
  if (typeof href !== "string" || href.length === 0 || href.length > 500) return false;
  if (/[\s\\]/.test(href)) return false;
  if (href.startsWith("#")) return /^#[a-z0-9-]+$/i.test(href);
  if (href.startsWith("/")) return !href.startsWith("//");
  try {
    const url = new URL(href);
    return url.protocol === "https:" && Boolean(url.hostname);
  } catch {
    return false; // not a full URL
  }
}

// "/pricing" and "#toc" stay on our site; https URLs open another site.
export function isInternalHref(href) {
  return href.startsWith("/") || href.startsWith("#");
}

// "See [pricing](/pricing)." →
//   [{ type: "text", text: "See " },
//    { type: "link", text: "pricing", href: "/pricing", internal: true },
//    { type: "text", text: "." }]
// A link with an unsafe target becomes plain text (only its label is kept).
export function parseInline(text) {
  const source = String(text ?? "");
  const parts = [];
  let last = 0;

  for (const match of source.matchAll(TOKEN)) {
    if (match.index > last) parts.push({ type: "text", text: source.slice(last, match.index) });
    const [, label, href, code] = match;
    if (code !== undefined) {
      parts.push({ type: "code", text: code });
    } else if (isSafeHref(href)) {
      parts.push({ type: "link", text: label, href, internal: isInternalHref(href) });
    } else {
      parts.push({ type: "text", text: label });
    }
    last = match.index + match[0].length;
  }

  if (last < source.length) parts.push({ type: "text", text: source.slice(last) });
  return parts;
}

// The words a reader sees (link labels, not URLs). Used for reading time.
export function plainText(text) {
  return parseInline(text)
    .map((part) => part.text)
    .join("");
}
