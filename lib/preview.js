import { z } from "zod";
import { clickLimitReached } from "@/lib/clickLimit";
import { connectDB } from "@/lib/db";
import { shortUrlFor } from "@/lib/links";
import { notLiveYet } from "@/lib/routing";
import { LinkModel } from "@/models/Link";

// Link preview (/preview/[code]): tells a visitor what a short link is BEFORE
// they open it. Nothing is fetched from the destination and no click is
// counted: we only read the link from the database (and the click counter
// from Redis, read-only).
//
// Status follows the same rules, in the same order, as the redirect
// (app/[code]/route.js):
//   "paused"     the owner turned the link off (isActive: false)
//   "scheduled"  smart routing start time not reached yet (notLiveYet)
//   "expired"    expiry date passed, or every allowed click used up
//   "active"     the link works
// Safety:
//   "unsafe"     blocked by Google Safe Browsing: destination NOT shown
//   "reported"   a visitor reported it (the link still works)
//   "safe"       no warning on it
// Password links never show their destination either.

export const PREVIEW_STATUS = { ACTIVE: "active", PAUSED: "paused", SCHEDULED: "scheduled", EXPIRED: "expired" };

// Short codes and aliases are letters, digits and "-" (lower-cased like the redirect).
const codeSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9-]+$/i)
  .transform((code) => code.toLowerCase());

async function previewStatus(link, now) {
  if (!link.isActive) return PREVIEW_STATUS.PAUSED;
  if (notLiveYet(link, now)) return PREVIEW_STATUS.SCHEDULED;
  if (link.expiresAt && new Date(link.expiresAt).getTime() <= now) return PREVIEW_STATUS.EXPIRED;
  if (await clickLimitReached(link.code, link.maxClicks)) return PREVIEW_STATUS.EXPIRED;
  return PREVIEW_STATUS.ACTIVE;
}

// true when /preview/<code> has a link to show (proxy.js uses it to answer a
// real 404 before the page starts streaming). Same rule as getLinkPreview().
export async function previewExists(rawCode) {
  const parsed = codeSchema.safeParse(rawCode);
  if (!parsed.success) return false;
  await connectDB();
  return Boolean(await LinkModel.exists({ code: parsed.data, isDeleted: false }));
}

// → null for an unknown or deleted code, else
//   { code, shortUrl, status, safety, hasPassword, destination, hasRouting, usesFallback }
//   destination is null when it must stay hidden (password or unsafe).
export async function getLinkPreview(rawCode, now = Date.now()) {
  const parsed = codeSchema.safeParse(rawCode);
  if (!parsed.success) return null;

  await connectDB();
  const link = await LinkModel.findOne({ code: parsed.data, isDeleted: false })
    .select("+passwordHash code domain longUrl isActive expiresAt maxClicks safetyStatus reportCount routing")
    .lean();
  if (!link) return null;

  const hasPassword = Boolean(link.passwordHash);
  const safety = link.safetyStatus === "unsafe" ? "unsafe" : (link.reportCount ?? 0) > 0 ? "reported" : "safe";
  const routing = link.routing ?? {};
  const status = await previewStatus(link, now);

  return {
    code: link.code,
    shortUrl: shortUrlFor(link.code, link.domain),
    status,
    safety,
    // Google Safe Browsing already checked it ("safe") or not yet ("unchecked").
    safeBrowsingChecked: link.safetyStatus === "safe",
    hasPassword,
    destination: hasPassword || safety === "unsafe" ? null : link.longUrl,
    // Smart routing rules or an A/B test can send some visitors elsewhere.
    hasRouting: (routing.rules?.length ?? 0) > 0 || (routing.variants?.length ?? 0) > 0,
    // Same as the redirect: a scheduled or expired link with a fallback URL
    // sends visitors to that fallback page instead (its URL is not shown).
    usesFallback:
      Boolean(routing.fallbackUrl) && (status === PREVIEW_STATUS.SCHEDULED || status === PREVIEW_STATUS.EXPIRED),
  };
}
