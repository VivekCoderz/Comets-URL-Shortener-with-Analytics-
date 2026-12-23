import { z } from "zod";
import { cleanEvent } from "@/lib/analytics";
import { getCurrentUser } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { apiError, readJson } from "@/lib/errors";
import { clientIp, fixedWindowLimit, hashIp, tooManyResponse } from "@/lib/rateLimit";
import { recordVisit } from "@/lib/siteVisits";

// POST /api/visit  →  200 { known }   (components/SiteTracker.jsx, lib/siteVisits.js)
// Tells us a page of our own site was opened, is still open, or was used.
// A "leave" says the page was closed or is no longer in front.
// known: false = the visit had ended, so the page should send a new "view".

// Page views and actions per IP. Generous, because a college or office shares
// one IP. A "beat" or "leave" can't create anything, so it isn't counted (and
// costs no Redis command).
const LIMIT = 600;
const WINDOW_SECONDS = 10 * 60;

const text = (max) => z.string().max(max).optional();
const tab = z.uuid().optional(); // the open page (components/SiteTracker.jsx)
const visitSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("view"),
    path: z.string().min(1).max(500),
    referrer: text(2000),
    utmSource: text(200),
    utmCampaign: text(200),
    tab,
  }),
  z.object({ type: z.enum(["beat", "leave"]), path: z.string().min(1).max(500), tab }),
  z.object({
    type: z.literal("action"),
    path: z.string().min(1).max(500),
    action: z.enum(["url_shortened", "qr_download", "link_copied", "upgrade_cta_click"]),
    params: z.record(z.string(), z.unknown()).optional(),
    tab,
  }),
]);

export async function POST(request) {
  const parsed = visitSchema.safeParse(await readJson(request));
  if (!parsed.success) return apiError("VALIDATION_ERROR", "Invalid visit", 400);
  const message = parsed.data;

  if (message.type === "view" || message.type === "action") {
    const limit = await fixedWindowLimit(`visit:${hashIp(clientIp(request))}`, LIMIT, WINDOW_SECONDS);
    if (!limit.ok) return tooManyResponse(apiError, limit.retryAfter);
  }
  if (message.type === "action") {
    // Only values from the EVENTS list (lib/analytics.js) are kept.
    const { params } = cleanEvent(message.action, message.params);
    message.detail = params.source ?? params.plan;
  }

  await connectDB();
  const known = await recordVisit(request, await getCurrentUser(), message);
  return Response.json({ known }, { headers: { "cache-control": "no-store" } });
}
