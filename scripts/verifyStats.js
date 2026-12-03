// Test T15: checks that the DailyStat numbers the click flush wrote match the
// raw Click documents they came from. Read-only: it changes nothing.
// Run with:  npm run verify:stats            (last 30 days)
//            npm run verify:stats -- 60      (last 60 days)
// Exit code 1 if any day of any link is off, so CI or a cron can alert.
//
// Raw clicks are deleted after 180 days (TTL index), so only recent days can
// be checked. Clicks still waiting in the Redis queue are not in Mongo yet:
// run it after a flush, or today's numbers may lag.

import mongoose from "mongoose";
import { getEnv } from "../lib/env.js";
import { istDay } from "../lib/time.js";
import { ClickModel } from "../models/Click.js";
import { DailyStatModel } from "../models/DailyStat.js";
import { statsFromClicks } from "./statsFromClicks.js";

const FIELDS = ["clicks", "uniqueClicks", "refreshes", "qrClicks"];

async function main() {
  const days = Math.min(Math.max(Number(process.argv[2]) || 30, 1), 179);
  // Whole IST days only: start at the beginning of the first day.
  const firstDay = istDay(new Date(Date.now() - (days - 1) * 86_400_000));
  const since = new Date(`${firstDay}T00:00:00+05:30`);
  await mongoose.connect(getEnv().MONGODB_URI, { serverSelectionTimeoutMS: 5000 });

  const clicks = await ClickModel.find({ clickedAt: { $gte: since } }).lean();
  const expected = new Map(statsFromClicks(clicks).map((s) => [`${s.linkId}|${s.day}`, s]));
  const stored = await DailyStatModel.find({ day: { $gte: firstDay } }).lean();

  const problems = [];
  for (const stat of stored) {
    const key = `${stat.linkId}|${stat.day}`;
    const want = expected.get(key);
    expected.delete(key);
    for (const field of FIELDS) {
      const got = stat[field] ?? 0;
      const should = want?.[field] ?? 0;
      if (got !== should) problems.push(`${stat.linkId} ${stat.day} ${field}: stored ${got}, clicks say ${should}`);
    }
  }
  for (const missing of expected.values()) {
    problems.push(`${missing.linkId} ${missing.day}: no DailyStat for ${missing.clicks} clicks`);
  }

  console.log(`Checked ${clicks.length} clicks against ${stored.length} daily stats since ${firstDay}.`);
  if (problems.length > 0) {
    console.error(`${problems.length} mismatch(es):\n  ${problems.slice(0, 50).join("\n  ")}`);
    process.exitCode = 1;
  } else {
    console.log("OK: every daily number matches the raw clicks.");
  }
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
