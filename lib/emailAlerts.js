import { randomUUID } from "node:crypto";
import { connectDB } from "@/lib/db";
import { emailPrefs } from "@/lib/emailPrefs";
import { firstClickEmail, weeklyReportEmail } from "@/lib/emailTemplates";
import { emailConfig, openMailer } from "@/lib/mailer";
import { getRedis } from "@/lib/redis";
import { istDay, weekStart } from "@/lib/time";
import { DailyStatModel } from "@/models/DailyStat";
import { LinkModel } from "@/models/Link";
import { UserModel } from "@/models/User";

// Decides who gets which email, and when (texts: lib/emailTemplates.js,
// sending: lib/mailer.js). Runs in the every-minute cron, after the click
// flush (app/api/cron/flush-clicks/route.js):
//
//   1. "Aapke link par pehla click aaya": the flush marks a link when its first
//      real click is saved (markFirstClicks), the next step here emails the owner.
//   2. Weekly report: Monday from 9 AM India time, for last Monday to Sunday.
//      Only to people whose links got at least one click that week.
//
// Without the Gmail keys both parts return at once and change nothing.
//
// Each email is noted in MongoDB BEFORE it is sent, and the note is taken back
// if sending fails. So a crash can lose an email, but does not repeat it.

// Gmail stops an account for up to a day after 500 emails in 24 hours. Our
// counter restarts at midnight, so two days in a row must fit: 2 × 240 < 500.
export const DAILY_EMAIL_LIMIT = 240;
export const RESEND_DAILY_EMAIL_LIMIT = 5_000;
export const ALERT_GAP_HOURS = 3; // one person gets at most one alert in this time
const ALERT_MAX_AGE_MS = 24 * 60 * 60 * 1000; // older "first click" news is dropped
const BATCH = 25; // people per kind and run
const RUN_BUDGET_MS = 15_000; // start no new email after this; the next run goes on
const LOCK_SECONDS = 60;
const PAUSE_SECONDS = 30 * 60; // after a failure, so a wrong password isn't retried every minute
const DAY_MS = 24 * 60 * 60 * 1000;

// Called by the flush (lib/clicks.js) with linkId → { count }, the clicks it
// just added. A link whose total equals that count had none before.
export async function markFirstClicks(perLink, now = new Date()) {
  if (perLink.size === 0 || !emailConfig()) return;
  await LinkModel.updateMany(
    {
      userId: { $ne: null }, // guest links have nobody to write to
      $or: [...perLink].map(([linkId, { count }]) => ({ _id: linkId, totalClicks: count })),
    },
    { $set: { firstClickAlertAt: now } },
  );
}

// Returns null when there was nothing to do, else { firstClick, weekly, failed }
// (how many emails) for the cron's log line.
// `open` and `prefix` (Redis keys) are only replaced in tests.
export async function sendDueEmails({ now = new Date(), open = openMailer, prefix = "" } = {}) {
  const config = emailConfig();
  if (!config) return null;
  await connectDB();

  // Cheap checks first: most runs end here.
  const week = reportWeek(now);
  const doneKey = `${prefix}email:weekly-done:${week?.from}`;
  const alertsDue = await LinkModel.exists({ firstClickAlertAt: { $exists: true } });
  const weeklyDue = week !== null && !(await getRedis().get(doneKey));
  if (!alertsDue && !weeklyDue) return null;

  const redis = getRedis();
  if (await redis.get(`${prefix}email:pause`)) return null;
  const lockKey = `${prefix}lock:emails`;
  const lockId = randomUUID();
  if (!(await redis.set(lockKey, lockId, { nx: true, ex: LOCK_SECONDS }))) return null;

  const dailyLimit = config.provider === "resend" ? RESEND_DAILY_EMAIL_LIMIT : DAILY_EMAIL_LIMIT;
  const run = createRun({ redis, prefix, now, dailyLimit, open: () => open(config) });
  try {
    if (alertsDue) await sendFirstClickAlerts(run, now);
    if (weeklyDue && (await sendWeeklyReports(run, week))) {
      await redis.set(doneKey, 1, { ex: 8 * 24 * 60 * 60 });
    }
  } finally {
    run.close();
    if ((await redis.get(lockKey)) === lockId) await redis.del(lockKey);
  }
  return run.result;
}

// Sends the emails of one cron run over one connection, and stops when the
// time or the day's limit is used up, or when the provider refuses us.
function createRun({ redis, prefix, now, dailyLimit = DAILY_EMAIL_LIMIT, open }) {
  const startedAt = Date.now();
  const countKey = `${prefix}email:sent:${istDay(now)}`;
  const result = { firstClick: 0, weekly: 0, failed: 0 };
  let mailer = null;
  let stopped = false;

  // false = not sent and worth another try later.
  async function send(kind, mail) {
    try {
      mailer ??= await open();
      await mailer.send(mail);
      result[kind] += 1;
      await redis.pipeline().incr(countKey).expire(countKey, 2 * 24 * 60 * 60).exec();
      return true;
    } catch (error) {
      result.failed += 1;
      // The address itself is never logged.
      console.warn(`[email] ${kind} not sent: ${error?.message ?? error}`);
      if (error?.badRecipient) return true; // trying this address again won't help
      stopped = true;
      await redis.set(`${prefix}email:pause`, 1, { ex: PAUSE_SECONDS });
      return false;
    }
  }

  async function canSend() {
    if (stopped || Date.now() - startedAt > RUN_BUDGET_MS) return false;
    return Number((await redis.get(countKey)) ?? 0) < dailyLimit;
  }

  return { result, send, canSend, close: () => mailer?.close() };
}

async function sendFirstClickAlerts(run, now) {
  await LinkModel.updateMany(
    { firstClickAlertAt: { $lt: new Date(now.getTime() - ALERT_MAX_AGE_MS) } },
    { $unset: { firstClickAlertAt: 1 } },
  );

  const owners = await LinkModel.distinct("userId", { firstClickAlertAt: { $exists: true } });
  const users = await UserModel.find({ _id: { $in: owners } }, { email: 1, status: 1, emailPrefs: 1, emailLog: 1 }).lean();

  // People who don't want this email (or whose account is gone or blocked).
  const wanted = users.filter((user) => user.status === "active" && emailPrefs(user).firstClick);
  const wantedIds = new Set(wanted.map((user) => String(user._id)));
  const unwanted = owners.filter((id) => !wantedIds.has(String(id)));
  if (unwanted.length > 0) {
    await LinkModel.updateMany({ userId: { $in: unwanted } }, { $unset: { firstClickAlertAt: 1 } });
  }

  // Someone who had an alert a short while ago waits; their links then come
  // together in one email.
  const gapStart = new Date(now.getTime() - ALERT_GAP_HOURS * 60 * 60 * 1000);
  const ready = wanted.filter((user) => !(user.emailLog?.firstClickAt > gapStart)).slice(0, BATCH);

  for (const user of ready) {
    if (!(await run.canSend())) return;
    const marked = await LinkModel.find(
      { userId: user._id, firstClickAlertAt: { $exists: true } },
      { code: 1, domain: 1, isDeleted: 1, firstClickAlertAt: 1 },
    ).lean();
    await LinkModel.updateMany({ _id: { $in: marked.map((link) => link._id) } }, { $unset: { firstClickAlertAt: 1 } });
    const links = marked.filter((link) => !link.isDeleted);
    if (links.length === 0) continue;

    await UserModel.updateOne({ _id: user._id }, { $set: { "emailLog.firstClickAt": now } });
    if (await run.send("firstClick", firstClickEmail(user, links))) continue;

    // Not sent: put everything back for the next try.
    const previous = user.emailLog?.firstClickAt;
    await UserModel.updateOne(
      { _id: user._id },
      previous ? { $set: { "emailLog.firstClickAt": previous } } : { $unset: { "emailLog.firstClickAt": 1 } },
    );
    await LinkModel.bulkWrite(
      links.map((link) => ({
        updateOne: { filter: { _id: link._id }, update: { $set: { firstClickAlertAt: link.firstClickAlertAt } } },
      })),
    );
  }
}

// ---- Weekly report --------------------------------------------------------------

const dayBefore = (day, days) => istDay(new Date(Date.parse(`${day}T00:00:00+05:30`) - days * DAY_MS));

// The week to report on, or null when it isn't time: Monday to Wednesday,
// 9 AM to 9 PM India time (Monday is enough unless the daily limit is reached).
export function reportWeek(now) {
  const today = istDay(now);
  const monday = weekStart(today);
  const hour = (now.getTime() - Date.parse(`${today}T00:00:00+05:30`)) / (60 * 60 * 1000);
  if (hour < 9 || hour >= 21 || today > dayBefore(monday, -2)) return null;
  return { from: dayBefore(monday, 7), to: dayBefore(monday, 1), previousFrom: dayBefore(monday, 14) };
}

// Returns true when everybody has their report.
async function sendWeeklyReports(run, week) {
  const owners = await DailyStatModel.distinct("userId", {
    day: { $gte: week.from, $lte: week.to },
    clicks: { $gt: 0 },
    userId: { $ne: null },
  });
  const users = await UserModel.find(
    { _id: { $in: owners }, status: "active", "emailPrefs.weekly": { $ne: false }, "emailLog.weeklyFor": { $ne: week.from } },
    { email: 1, emailLog: 1 },
  )
    .limit(BATCH + 1)
    .lean();

  for (const user of users.slice(0, BATCH)) {
    if (!(await run.canSend())) return false;
    const report = await weeklyReport(user._id, week);
    await UserModel.updateOne({ _id: user._id }, { $set: { "emailLog.weeklyFor": week.from } });
    if (await run.send("weekly", weeklyReportEmail(user, report))) continue;
    await UserModel.updateOne({ _id: user._id }, { $unset: { "emailLog.weeklyFor": 1 } });
    return false;
  }
  return users.length <= BATCH;
}

// One person's numbers, from the daily totals (never the raw clicks).
export async function weeklyReport(userId, week) {
  const stats = await DailyStatModel.find(
    { userId, day: { $gte: week.previousFrom, $lte: week.to } },
    { linkId: 1, day: 1, clicks: 1, qrClicks: 1 },
  ).lean();

  const report = { from: week.from, to: week.to, clicks: 0, previousClicks: 0, qrClicks: 0, topLinks: [] };
  const perLink = new Map();
  for (const stat of stats) {
    if (stat.day < week.from) {
      report.previousClicks += stat.clicks;
      continue;
    }
    report.clicks += stat.clicks;
    report.qrClicks += stat.qrClicks;
    perLink.set(String(stat.linkId), (perLink.get(String(stat.linkId)) ?? 0) + stat.clicks);
  }

  const links = await LinkModel.find({ _id: { $in: [...perLink.keys()] }, isDeleted: false }, { code: 1, domain: 1 }).lean();
  report.topLinks = links
    .map((link) => ({ code: link.code, domain: link.domain, clicks: perLink.get(String(link._id)) }))
    .filter((link) => link.clicks > 0)
    .sort((a, b) => b.clicks - a.clicks)
    .slice(0, 3);
  return report;
}
