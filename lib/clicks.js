import { randomUUID } from "node:crypto";
import { connectDB } from "@/lib/db";
import { markFirstClicks } from "@/lib/emailAlerts";
import { planFor } from "@/lib/plans";
import { getRedis } from "@/lib/redis";
import { rollupClicks } from "@/lib/stats";
import { istDay } from "@/lib/time";
import { ClickModel } from "@/models/Click";
import { LinkModel } from "@/models/Link";
import { UserModel } from "@/models/User";

// Click tracking without slowing down the redirect (PRD section 4.2, figure 3).
//
//   redirect ──after()──► pushClickEvent() ──► Redis list "clicks:queue"
//   every minute (cron) or after a redirect ──► flushClicks()
//       1. take the lock "lock:flush" (only one flush at a time)
//       2. move up to 500 events: clicks:queue ──LMOVE──► clicks:processing
//       3. turn each event into a Click document (enrich), then drop the
//          clicks of owners over their plan's monthly tracked clicks
//       4. insertMany into MongoDB
//       5. add the new clicks to the daily stats (lib/stats.js, CMT-26)
//       6. only if MongoDB said OK: clear clicks:processing
//
// If the flush crashes between 2 and 6, the events wait in clicks:processing
// and the next flush tries them again. eventId is unique in MongoDB, so a
// retried event can never be counted twice.

// How many events one flush moves (PRD 4.2).
export const BATCH_SIZE = 500;
// The lock expires by itself after 10 s, so a crashed flush can't block forever.
const LOCK_SECONDS = 10;

// Redis key names. `prefix` is only used by the tests, so they never touch the
// real queue that everybody's dev server shares.
function keys(prefix = "") {
  return {
    queue: `${prefix}clicks:queue`,
    processing: `${prefix}clicks:processing`,
    lock: `${prefix}lock:flush`,
  };
}

// Called by the redirect inside after() (Aayush, CMT-25) with
// { eventId, linkId, time, ip, ua, referrer, country, source }.
// One Redis command, so it is fast.
export async function pushClickEvent(event, { prefix } = {}) {
  await getRedis().lpush(keys(prefix).queue, JSON.stringify(event));
}

// Moves one batch of click events from Redis into MongoDB.
//
// `enrich(event)` turns a raw event into the Click fields that need work:
// visitorHash, device, browser, os, referrer domain, isBot, isRefresh.
// That is Imran's lib/enrich.js (CMT-24); the cron route passes it in.
// It is called one event at a time, oldest first, because the refresh check
// ("seen this visitor before?") depends on the order.
//
// Returns what happened, so the cron route can log it (PRD section 6):
//   { skipped: true }               another flush holds the lock
//   { moved, saved, duplicates }    moved = events in this batch
//   + capped (only when > 0)        clicks not saved: the owner is over the
//                                   plan's monthly tracked clicks
export async function flushClicks({ enrich, batchSize = BATCH_SIZE, prefix } = {}) {
  if (typeof enrich !== "function") {
    throw new Error("flushClicks needs an enrich(event) function (lib/enrich.js, CMT-24)");
  }

  const redis = getRedis();
  const k = keys(prefix);

  // 1. Lock. SET NX only succeeds if the key does not exist yet.
  // The random value means we only ever delete our own lock (see `finally`).
  const lockId = randomUUID();
  const gotLock = await redis.set(k.lock, lockId, { nx: true, ex: LOCK_SECONDS });
  if (!gotLock) return { skipped: true };

  try {
    // 2. Events left in clicks:processing by a flush that failed are retried
    // first. Otherwise move a new batch from the queue.
    let batch = await redis.lrange(k.processing, 0, -1);

    if (batch.length === 0) {
      // LLEN first, so we never send 500 LMOVEs when only 3 events are waiting
      // (the free Upstash tier limits the number of commands).
      const waiting = await redis.llen(k.queue);
      if (waiting === 0) return { moved: 0, saved: 0, duplicates: 0 };

      // LPUSH adds new events on the left, so the oldest are on the right.
      // LMOVE right → left moves the oldest first. A pipeline sends all the
      // LMOVEs in one HTTP request; each one is still atomic, so an event is
      // always in exactly one of the two lists.
      const pipeline = redis.pipeline();
      for (let i = 0; i < Math.min(waiting, batchSize); i++) {
        pipeline.lmove(k.queue, k.processing, "right", "left");
      }
      batch = (await pipeline.exec()).filter((event) => event !== null);
      if (batch.length === 0) return { moved: 0, saved: 0, duplicates: 0 };
    } else {
      // LRANGE lists clicks:processing newest first; flip it to oldest first.
      batch.reverse();
    }

    // The Upstash client already turns stored JSON back into objects.
    const events = batch.map((event) => (typeof event === "string" ? JSON.parse(event) : event));

    // 3. Build the Click documents.
    await connectDB();
    const owners = await linkOwners(events);
    const docs = [];
    for (const event of events) {
      docs.push({
        ...(await enrich(event)),
        eventId: event.eventId,
        linkId: event.linkId,
        // Copy of the link owner, for fast per-user queries; null = guest link.
        userId: owners.get(String(event.linkId)) ?? null,
        clickedAt: new Date(event.time), // the time of the redirect, not of this insert
        country: event.country || "Unknown",
        ...(event.city ? { city: event.city } : {}),
        source: event.source === "qr" ? "qr" : "link",
        ...(["A", "B", "C", "D"].includes(event.variant) ? { variant: event.variant } : {}),
      });
    }

    // 3b. Monthly tracked-click caps (lib/plans.js monthlyTrackedClicks).
    const kept = await applyClickCaps(docs, prefix);
    const capped = docs.length - kept.length;

    // 4. Save. ordered: false = keep inserting after a failed document.
    const duplicates = await insertClicks(kept);

    // 5. Daily stats, only for the clicks saved just now. A duplicate was
    // already counted by an earlier flush, so it must not be counted again.
    const saved = kept.filter((_, index) => !duplicates.has(index));
    await rollupClicks(saved, { prefix });
    // The links table shows Link.totalClicks, so add the new clicks to it too.
    await addLinkTotals(saved);
    // The owners' monthly counters, only after MongoDB saved the clicks.
    await addTrackedCounts(saved, prefix);

    // 6. MongoDB said OK, so these events are safe: clear the processing list.
    await redis.del(k.processing);
    return {
      moved: events.length,
      saved: kept.length - duplicates.size,
      duplicates: duplicates.size,
      ...(capped > 0 ? { capped } : {}),
    };
  } finally {
    // Release the lock, but only if it is still ours (it may have expired and
    // been taken by another flush in the meantime).
    if ((await redis.get(k.lock)) === lockId) await redis.del(k.lock);
  }
}

// Adds the batch's clicks to each link's totalClicks and lastClickedAt (one
// bulkWrite). Same rule as the daily stats: bots and refreshes are not counted.
async function addLinkTotals(clicks) {
  const perLink = new Map(); // linkId → { count, last }
  for (const click of clicks) {
    if (click.isBot || click.isRefresh) continue;
    const id = String(click.linkId);
    const entry = perLink.get(id) ?? { count: 0, last: click.clickedAt };
    entry.count += 1;
    if (click.clickedAt > entry.last) entry.last = click.clickedAt;
    perLink.set(id, entry);
  }
  if (perLink.size === 0) return;

  await LinkModel.bulkWrite(
    [...perLink].map(([linkId, { count, last }]) => ({
      updateOne: {
        filter: { _id: linkId },
        update: { $inc: { totalClicks: count }, $max: { lastClickedAt: last } },
      },
    })),
    { ordered: false },
  );

  // For the "first click" email. The clicks are saved by now, so a problem
  // here must not make the whole batch run again.
  try {
    await markFirstClicks(perLink);
  } catch (error) {
    console.warn(`[email] could not mark first clicks: ${error?.message ?? error}`);
  }
}

// ---- Monthly tracked-click caps ---------------------------------------------
// Each plan saves up to monthlyTrackedClicks clicks a month (India time) across
// all of the owner's links (team decision, 21 Dec 2026). After that the links
// still redirect, but their clicks are not saved until the next month, so
// analytics, the daily stats and totalClicks stop growing. Guest links (no
// owner) have no cap.
//
// One Redis counter per owner and month: clicks:tracked:<userId>:<YYYY-MM>.
// It counts the clicks analytics count (not bots, not refreshes), and goes up
// only AFTER MongoDB saved them. So a retried batch can never be counted twice;
// at worst a crash right after the save misses a few, in the owner's favour.
const TRACKED_KEY_SECONDS = 40 * 24 * 60 * 60; // a little longer than a month

const istMonth = (date) => istDay(date).slice(0, 7); // "2026-12"
const trackedKey = (prefix, userId, date) => `${prefix}clicks:tracked:${userId}:${istMonth(date)}`;
const countsInAnalytics = (doc) => !doc.isBot && !doc.isRefresh;

// Returns the Click documents to save: everything except the clicks of owners
// who reached their cap (their bots and refreshes are dropped too).
async function applyClickCaps(docs, prefix = "") {
  const owned = docs.filter((doc) => doc.userId);
  if (owned.length === 0) return docs;

  // Each owner's plan, in one query.
  const ownerIds = [...new Set(owned.map((doc) => String(doc.userId)))];
  const users = await UserModel.find({ _id: { $in: ownerIds } }, { plan: 1 }).lean();
  const caps = new Map(users.map((user) => [String(user._id), planFor(user).monthlyTrackedClicks]));

  // Every owner's counter for the months in this batch, in one MGET.
  const counterKeys = [...new Set(owned.map((doc) => trackedKey(prefix, doc.userId, doc.clickedAt)))];
  const values = await getRedis().mget(...counterKeys);
  const used = new Map(counterKeys.map((key, i) => [key, Number(values[i] ?? 0)]));

  // Oldest first, so the clicks that fit under the cap are the earliest ones.
  return docs.filter((doc) => {
    const cap = doc.userId ? caps.get(String(doc.userId)) : undefined;
    if (!cap) return true; // guest link, or the owner was deleted
    const key = trackedKey(prefix, doc.userId, doc.clickedAt);
    if (used.get(key) >= cap) return false;
    if (countsInAnalytics(doc)) used.set(key, used.get(key) + 1);
    return true;
  });
}

// This month's tracked clicks for the dashboard: { used, limit }.
// Clicks still waiting in the queue (up to a minute) are not counted yet.
// Returns null if Redis can't be read, so the caller can leave it out instead
// of failing (GET /api/auth/me must keep working).
export async function getMonthlyClicks(user, { prefix = "", now = new Date() } = {}) {
  const limit = planFor(user).monthlyTrackedClicks;
  try {
    const used = Number((await getRedis().get(trackedKey(prefix, user._id, now))) ?? 0);
    return { used: Math.min(used, limit), limit };
  } catch (error) {
    console.error("[clicks] could not read the monthly counter", error);
    return null;
  }
}

// Adds the clicks just saved to their owners' monthly counters (one pipeline).
async function addTrackedCounts(saved, prefix = "") {
  const perKey = new Map();
  for (const doc of saved) {
    if (!doc.userId || !countsInAnalytics(doc)) continue;
    const key = trackedKey(prefix, doc.userId, doc.clickedAt);
    perKey.set(key, (perKey.get(key) ?? 0) + 1);
  }
  if (perKey.size === 0) return;

  const pipeline = getRedis().pipeline();
  for (const [key, count] of perKey) {
    pipeline.incrby(key, count);
    pipeline.expire(key, TRACKED_KEY_SECONDS);
  }
  await pipeline.exec();
}

// linkId → owner's userId, for every link in the batch, in one query.
async function linkOwners(events) {
  const ids = [...new Set(events.map((event) => String(event.linkId)))];
  const links = await LinkModel.find({ _id: { $in: ids } }, { userId: 1 }).lean();
  return new Map(links.map((link) => [String(link._id), link.userId]));
}

// insertMany that treats "this eventId is already saved" as success: that only
// happens when a batch is retried after a crash. Returns the positions (in
// `docs`) of the duplicates, so the flush knows which clicks are new.
// Any other error is thrown, so the batch stays in clicks:processing.
async function insertClicks(docs) {
  if (docs.length === 0) return new Set(); // every click was over a cap
  try {
    // throwOnValidationError: without it Mongoose silently drops a document that
    // fails validation (e.g. enrich forgot visitorHash), we would clear
    // clicks:processing and that click would be lost without any error.
    await ClickModel.insertMany(docs, { ordered: false, throwOnValidationError: true });
    return new Set();
  } catch (error) {
    const writeErrors = error?.writeErrors ?? [];
    const onlyDuplicates =
      error?.code === 11000 ||
      (writeErrors.length > 0 && writeErrors.every((writeError) => writeError.code === 11000));
    if (!onlyDuplicates) throw error;
    // Each write error says which document failed (`index`). If MongoDB didn't
    // tell us, we can't know which clicks are new, so throw and retry the batch.
    const positions = writeErrors.map((writeError) => writeError.index);
    if (positions.length === 0 || positions.some((index) => typeof index !== "number")) throw error;
    return new Set(positions);
  }
}
