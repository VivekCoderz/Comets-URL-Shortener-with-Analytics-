import { buildInsights } from "@/lib/insights";
import { lastIstDays } from "@/lib/stats";
import { ClickModel } from "@/models/Click";
import { DailyStatModel } from "@/models/DailyStat";
import { LinkModel } from "@/models/Link";

// Loads a user's numbers from MongoDB for lib/insights.js.
// Shared by GET /api/analytics/insights and the AI Copilot's tools.

const DAYS = 56; // 8 weeks: 4 for the trend, 4 more so "last week" has history

// Clicks per Indian hour (0–23) over the last 30 days, from raw clicks.
// $hour with timezone does the IST conversion inside MongoDB.
async function clicksPerHour(userId) {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const rows = await ClickModel.aggregate([
    { $match: { userId, clickedAt: { $gte: since }, isBot: false, isRefresh: false } },
    { $group: { _id: { $hour: { date: "$clickedAt", timezone: "Asia/Kolkata" } }, clicks: { $sum: 1 } } },
  ]);
  const hours = Array(24).fill(0);
  for (const row of rows) hours[row._id] = row.clicks;
  return hours;
}

export async function userInsights(userId) {
  const days = lastIstDays(DAYS);
  const [stats, hours] = await Promise.all([
    DailyStatModel.find({ userId, day: { $gte: days[0] } }).select("linkId day clicks").lean(),
    clicksPerHour(userId),
  ]);

  // Clicks per day (all links) and per link for the last 7 vs previous 7 days.
  const byDay = new Map(days.map((day) => [day, 0]));
  const lastWeek = new Set(days.slice(-7));
  const weekBefore = new Set(days.slice(-14, -7));
  const perLink = new Map();
  for (const stat of stats) {
    if (byDay.has(stat.day)) byDay.set(stat.day, byDay.get(stat.day) + (stat.clicks ?? 0));
    const id = String(stat.linkId);
    const entry = perLink.get(id) ?? { current: 0, previous: 0 };
    if (lastWeek.has(stat.day)) entry.current += stat.clicks ?? 0;
    if (weekBefore.has(stat.day)) entry.previous += stat.clicks ?? 0;
    perLink.set(id, entry);
  }

  const moverIds = [...perLink].filter(([, e]) => e.current > 0).map(([id]) => id);
  const codes = moverIds.length
    ? new Map(
        (await LinkModel.find({ _id: { $in: moverIds }, userId, isDeleted: false }).select("code").lean()).map((l) => [
          String(l._id),
          l.code,
        ]),
      )
    : new Map();
  const movers = moverIds.filter((id) => codes.has(id)).map((id) => ({ code: codes.get(id), ...perLink.get(id) }));

  const daily = [...byDay].map(([day, clicks]) => ({ day, clicks }));
  return { ...buildInsights({ daily, hours, movers }), hours };
}
