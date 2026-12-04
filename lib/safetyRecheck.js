import { connectDB } from "@/lib/db";
import { deleteLinkCache } from "@/lib/linkCache";
import { riskFields } from "@/lib/riskScore";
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
// Only a few links per run, so the free Google quota is never used up.

export const RECHECK_BATCH = 20;
export const RECHECK_AFTER_DAYS = 7;

export async function recheckLinks({ limit = RECHECK_BATCH, now = new Date(), check = checkUrlSafety } = {}) {
  await connectDB();
  const staleBefore = new Date(now.getTime() - RECHECK_AFTER_DAYS * 24 * 60 * 60 * 1000);

  const unchecked = await LinkModel.find({ isDeleted: false, safetyStatus: "unchecked" })
    .sort({ createdAt: 1 })
    .limit(limit)
    .select({ code: 1, longUrl: 1 })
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
          .select({ code: 1, longUrl: 1 })
          .lean()
      : [];

  const result = { checked: 0, safe: 0, unsafe: 0, unchecked: 0 };
  for (const link of [...unchecked, ...stale]) {
    const status = await check(link.longUrl);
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
