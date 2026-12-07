import { randomUUID } from "node:crypto";
import { clientIp } from "@/lib/clientIp";

// Builds the small click event the redirect pushes to the Redis queue
// (PRD section 4.1, event shape in lib/clicks.js). Shared by the normal
// redirect (app/[code]/route.js) and the password unlock route
// (app/api/r/[code]/unlock/route.js), so both record clicks the same way.
//
//   link   { id, code? }  the cached link (id = MongoDB id as a string)
//   source "qr" when the visitor scanned the QR code (?src=qr), else "link"
//
// The raw IP goes into the queue only for a few seconds: the flush turns it
// into the salted visitor hash and never stores it (privacy rule).
//   variant "A"–"D" when smart routing split the traffic (lib/routing.js)
export function buildClickEvent(request, link, { clickedAt = new Date(), source, variant } = {}) {
  const headers = request.headers;
  // Same IP rule as the rate limits (x-real-ip first, see lib/clientIp.js).
  // The click queue wants "" rather than "unknown" when there is no IP.
  const foundIp = clientIp(request);
  const ip = foundIp === "unknown" ? "" : foundIp;
  const fromQr = source ?? new URL(request.url).searchParams.get("src");

  return {
    eventId: randomUUID(),
    linkId: link.id,
    code: link.code ?? null,
    time: clickedAt.toISOString(),
    ip,
    ua: headers.get("user-agent") || "",
    referrer: headers.get("referer") || "",
    // Vercel adds these geo headers; on a laptop they are missing.
    country: headers.get("x-vercel-ip-country") || "Unknown",
    // City names arrive URL-encoded (e.g. "New%20Delhi").
    city: safeDecode(headers.get("x-vercel-ip-city")),
    source: fromQr === "qr" ? "qr" : "link",
    ...(variant ? { variant } : {}),
  };
}

function safeDecode(value) {
  if (!value) return null;
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
