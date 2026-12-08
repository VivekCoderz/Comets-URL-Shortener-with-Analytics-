import { connectDB } from "@/lib/db";
import { deleteLinkCache } from "@/lib/linkCache";
import { riskFields } from "@/lib/riskScore";
import { routingUrls } from "@/lib/routing";
import { checkUrlSafety } from "@/lib/safeBrowsing";
import { LinkModel } from "@/models/Link";

// Re-checks links with Safe Browsing (PRD FR-13, rule 7.12, Day 13 lane C).
//
// Runs inside the every-minute cron (app/api/cron/flush-clicks/route.js):
//   1. links saved as "unchecked" (Google was down or had no key), oldest first
//   2. "safe" links not checked for RECHECK_AFTER_DAYS: a page can turn bad later
// A link that is now unsafe is disabled (safetyStatus "unsafe", isActive false)
// and its cache entry is deleted, so the very next visitor sees the warning page.
//
// Every destination the redirect can send a visitor to is checked: the long URL
// AND the smart-routing URLs (rules, A/B variants, fallback). If ANY of them is
// unsafe, the whole link is treated as unsafe.
//
// Only a few links per run, so the free Google quota is never used up.

export const RECHECK_BATCH = 20;
export const RECHECK_AFTER_DAYS = 7;

// Fields the job needs from each link.
const FIELDS = { code: 1, longUrl: 1, routing: 1 };

// The long URL plus every routing URL, without duplicates.
function destinationsOf(link) {
  const routing = link.routing ?? {};
  const extra = routingUrls({
    rules: routing.rules ?? [],
    variants: routing.variants ?? [],
    fallbackUrl: routing.fallbackUrl ?? null,
  });
  return [...new Set([link.longUrl, ...extra])];
}

// One answer for the whole link:
//   "unsafe"    if any destination is unsafe (we stop asking Google right there)
//   "unchecked" if Google couldn't answer for at least one (try again next run)
//   "safe"      only when every destination is safe
async function checkLink(link, check) {
  let status = "safe";
  for (const url of destinationsOf(link)) {
    const answer = await check(url);
    if (answer === "unsafe") return "unsafe";
    if (answer === "unchecked") status = "unchecked";
  }
  return status;
}

export async function recheckLinks({ limit = RECHECK_BATCH, now = new Date(), check = checkUrlSafety } = {}) {
  await connectDB();
  const staleBefore = new Date(now.getTime() - RECHECK_AFTER_DAYS * 24 * 60 * 60 * 1000);

  const unchecked = await LinkModel.find({ isDeleted: false, safetyStatus: "unchecked" })
    .sort({ createdAt: 1 })
    .limit(limit)
    .select(FIELDS)
    .lean();
  const stale =
    unchecked.length < limit
      ? await LinkModel.find({
          isDeleted: false,
          safetyStatus: "safe",
          safetyCheckedAt: { $lt: staleBefore },
        })
          .sort({ safetyCheckedAt: 1 })
          .limit(limit - unchecked.length)
          .select(FIELDS)
          .lean()
      : [];

  const result = { checked: 0, safe: 0, unsafe: 0, unchecked: 0 };
  for (const link of [...unchecked, ...stale]) {
    const status = await checkLink(link, check);
    result.checked += 1;
    result[status] += 1;
    if (status === "unchecked") continue; // Google still can't answer: try again next time

    if (status === "unsafe") {
      await LinkModel.updateOne(
        { _id: link._id },
        { $set: { safetyStatus: "unsafe", safetyCheckedAt: now, isActive: false, risk: riskFields(link.longUrl, "unsafe") } },
      );
      // Best effort: the redirect also re-reads MongoDB within 24 h at the latest.
      await deleteLinkCache(link.code).catch((error) =>
        console.warn(`[safety] del link:${link.code} failed: ${error?.message ?? error}`),
      );
    } else {
      await LinkModel.updateOne({ _id: link._id }, { $set: { safetyStatus: "safe", safetyCheckedAt: now, risk: riskFields(link.longUrl, "safe") } });
    }
  }
  return result;
}
