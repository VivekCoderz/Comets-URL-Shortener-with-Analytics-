import { getCurrentUser } from "@/lib/auth";
import { apiError } from "@/lib/errors";
import { publicLink } from "@/lib/links";
import { getDailyQuota } from "@/lib/quota";
import { analyticsDays, groupDaily, summarizeStats } from "@/lib/stats";
import { istDay } from "@/lib/time";
import { analyticsQuerySchema, firstIssue } from "@/lib/validators";
import { DailyStatModel } from "@/models/DailyStat";
import { LinkModel } from "@/models/Link";

// GET /api/analytics/overview?range=7|30|90   (PRD FR-14, section 9)
//     or ?from=2026-11-01&to=2026-11-30, plus ?group=day|week|month
//     (same rules as the link analytics, see analyticsQuerySchema)
// Everything the dashboard overview page needs, across ALL the user's links:
//
// 200 {
//   range, from, to,
//   totals: { links, activeLinks, allTimeClicks, clicksToday, clicks, uniqueClicks, qrClicks, refreshes },
//   daily: [{ day, clicks }, …],                       every day of the range, 0 if none
//   group, series: [{ start, end, clicks }, …],        daily added up by day / week / month
//   breakdowns: { country, referrer, device, browser, os },
//   topLinks: [{ ...link, rangeClicks }, …],           up to 5, most clicks in the range first
//   quota: { limit, used, remaining }                  today's link allowance
// }
//
// Like the per-link analytics, it reads the DailyStat rollups (one small
// document per link per day), never the raw clicks.
export async function GET(request) {
  const user = await getCurrentUser(); // also connects to MongoDB
  if (!user) return apiError("UNAUTHORIZED", "Please log in", 401);

  const query = analyticsQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!query.success) return apiError("VALIDATION_ERROR", firstIssue(query.error), 400);

  const days = analyticsDays(query.data);
  // "Clicks today" is always today, even when a custom range ends earlier.
  const today = istDay();
  const linkFilter = { userId: user._id, isDeleted: false };

  const [stats, todayStats, links, activeLinks, styledQr, clickSum, quota] = await Promise.all([
    // The { userId: 1, day: 1 } index on DailyStat makes this fast.
    DailyStatModel.find({ userId: user._id, day: { $gte: days[0], $lte: days[days.length - 1] } }).lean(),
    // Today on its own, because a custom range may end before today.
    DailyStatModel.find({ userId: user._id, day: today }, { clicks: 1 }).lean(),
    LinkModel.countDocuments(linkFilter),
    LinkModel.countDocuments({ ...linkFilter, isActive: true }),
    // Has any QR code been designed yet? (first steps on the overview page)
    LinkModel.exists({ ...linkFilter, "qrStyle.fgColor": { $exists: true } }),
    LinkModel.aggregate([{ $match: linkFilter }, { $group: { _id: null, total: { $sum: "$totalClicks" } } }]),
    getDailyQuota(user),
  ]);

  const summary = summarizeStats(stats, days);
  const clicksToday = todayStats.reduce((sum, stat) => sum + (stat.clicks ?? 0), 0);

  // Clicks per link in the range → the 5 busiest links.
  const perLink = new Map();
  for (const stat of stats) {
    const id = String(stat.linkId);
    perLink.set(id, (perLink.get(id) ?? 0) + (stat.clicks ?? 0));
  }
  const topIds = [...perLink]
    .filter(([, clicks]) => clicks > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id]) => id);
  const topDocs = topIds.length
    ? await LinkModel.find({ _id: { $in: topIds }, ...linkFilter }).select("+passwordHash")
    : [];
  const topLinks = topDocs
    .map((link) => ({ ...publicLink(link), rangeClicks: perLink.get(String(link._id)) ?? 0 }))
    .sort((a, b) => b.rangeClicks - a.rangeClicks);

  return Response.json({
    range: summary.range,
    from: summary.from,
    to: summary.to,
    totals: {
      links,
      activeLinks,
      hasStyledQr: Boolean(styledQr),
      allTimeClicks: clickSum[0]?.total ?? 0,
      clicksToday,
      ...summary.totals,
    },
    daily: summary.daily,
    group: query.data.group,
    series: groupDaily(summary.daily, query.data.group),
    breakdowns: summary.breakdowns,
    topLinks,
    quota,
  });
}
