import { connectDB } from "@/lib/db";
import { deleteLinkCache } from "@/lib/linkCache";
import { riskFields } from "@/lib/riskScore";
import { routingUrls } from "@/lib/routing";
import { checkUrlSafety, googleCallsThisMonth } from "@/lib/safeBrowsing";
import { LinkModel } from "@/models/Link";

// Re-checks links with Google Web Risk (PRD FR-13, rule 7.12, Day 13 lane C).
//
// Runs inside the every-minute cron (app/api/cron/flush-clicks/route.js):
//   1. links saved as "unchecked" (Google was down or had no key), oldest first.
//      Always, so every link is checked in the end (PRD FR-13).
//   2. "safe" links not checked for RECHECK_AFTER_DAYS: a page can turn bad later.
//      Only links someone clicked in the last RECHECK_CLICKED_WITHIN_DAYS, and
//      only while this month's Google calls are under RECHECK_MONTHLY_CAP (team
//      decision, Dec 2026). Each Web Risk call costs money after the free
//      100,000 a month, so re-checking every link ever made, forever, would
//      cost more every month. A link nobody opens can't hurt anybody; once
//      someone clicks it again, the job picks it up again.
// A link that is now unsafe is disabled (safetyStatus "unsafe", isActive false)
// and its cache entry is deleted, so the very next visitor sees the warning page.
//
// Every destination the redirect can send a visitor to is checked: the long URL
// AND the smart-routing URLs (rules, A/B variants, fallback). If ANY of them is
// unsafe, the whole link is treated as unsafe.
//
// Only a few links per run, so Google is never asked too much at once.

export const RECHECK_BATCH = 20;
export const RECHECK_AFTER_DAYS = 7;
export const RECHECK_CLICKED_WITHIN_DAYS = 30;
// Google calls in a month (all of them: new links too) after which "safe"
// links wait for next month. 20,000 below the free 100,000, so new links and
// "unchecked" links (never capped) still have room.
export const RECHECK_MONTHLY_CAP = 80_000;

const DAY_MS = 24 * 60 * 60 * 1000;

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

// How many more "safe" links may be re-checked this month. 0 when the cap is
// reached, or when Redis can't tell us the count (better to wait a minute than
// to run up a bill we can't see).
async function roomUnderCap(callsThisMonth, now) {
  try {
    return Math.max(0, RECHECK_MONTHLY_CAP - (await callsThisMonth(now)));
  } catch (error) {
    console.warn(`[safety] can't read this month's Google calls, skipping safe re-checks: ${error?.message ?? error}`);
    return 0;
  }
}

// `check` and `callsThisMonth` are only replaced in tests.
export async function recheckLinks({
  limit = RECHECK_BATCH,
  now = new Date(),
  check = checkUrlSafety,
  callsThisMonth = (date) => googleCallsThisMonth({ now: date }),
} = {}) {
  await connectDB();
  const staleBefore = new Date(now.getTime() - RECHECK_AFTER_DAYS * DAY_MS);
  const clickedSince = new Date(now.getTime() - RECHECK_CLICKED_WITHIN_DAYS * DAY_MS);

  const unchecked = await LinkModel.find({ isDeleted: false, safetyStatus: "unchecked" })
    .sort({ createdAt: 1 })
    .limit(limit)
    .select(FIELDS)
    .lean();

  // The cap counts links, not calls: a link with smart routing can need a few
  // calls, so a month can end a little over the cap. Close enough.
  let staleRoom = limit - unchecked.length;
  let capReached = false;
  if (staleRoom > 0) {
    const room = await roomUnderCap(callsThisMonth, now);
    capReached = room === 0;
    staleRoom = Math.min(staleRoom, room);
  }
  const stale =
    staleRoom > 0
      ? await LinkModel.find({
          isDeleted: false,
          safetyStatus: "safe",
          safetyCheckedAt: { $lt: staleBefore },
          lastClickedAt: { $gte: clickedSince },
        })
          .sort({ safetyCheckedAt: 1 })
          .limit(staleRoom)
          .select(FIELDS)
          .lean()
      : [];

  const result = { checked: 0, safe: 0, unsafe: 0, unchecked: 0 };
  // Shows up in the cron's log line, so we can see when the cap stops re-checks.
  if (capReached) result.capReached = true;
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
