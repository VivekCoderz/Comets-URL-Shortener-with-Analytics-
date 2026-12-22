import { getEnv } from "@/lib/env";
import { istDay, istDayStart, istDaysBetween } from "@/lib/time";
import { AbuseReportModel } from "@/models/AbuseReport";
import { AuditLogModel } from "@/models/AuditLog";
import { DailyStatModel } from "@/models/DailyStat";
import { LinkModel } from "@/models/Link";
import { UserModel } from "@/models/User";

// The team's admin page (/dashboard/admin, GET /api/admin/overview).
// This file: data the app already saves (accounts, logins, links, clicks,
// activity, reports). Since 22 Dec 2026 (team decision) the page also shows
// visits to our own site: lib/siteVisits.js saves them, lib/adminTraffic.js
// reads them. Never a password, an IP (or its hash) or an API key.

// ---- Who is an admin ---------------------------------------------------------

// The emails in ADMIN_EMAILS ("a@x.com, b@y.com"), lower case.
export function adminEmails() {
  return (getEnv().ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

// An admin is an account with one of those emails that signed in with Google.
// Google checked that email; a password sign-up has no email check, so
// without this anyone could sign up first with an admin's email.
export function isAdmin(user) {
  if (!user?.googleId || !user.email) return false;
  return adminEmails().includes(String(user.email).toLowerCase());
}

// ---- The numbers ---------------------------------------------------------------

const DAY_MS = 24 * 60 * 60 * 1000;
const CHART_DAYS = 14; // sign-ups and clicks per day
const RECENT_ACTIVITY = 50;
const NEWEST_USERS = 25;
const TOP_LINKS = 10;

// Everything the admin page shows, counted at `now`. Days are India days
// (lib/time.js), like the rest of the app. Call connectDB() first.
export async function getAdminOverview(now = new Date()) {
  const today = istDay(now);
  const todayStart = istDayStart(now);
  const weekAgo = new Date(now.getTime() - 7 * DAY_MS);
  const monthAgo = new Date(now.getTime() - 30 * DAY_MS);
  const firstDay = istDay(new Date(now.getTime() - (CHART_DAYS - 1) * DAY_MS));
  const weekFirstDay = istDay(new Date(now.getTime() - 6 * DAY_MS));
  const days = istDaysBetween(firstDay, today);

  const [
    usersTotal,
    usersToday,
    usersWeek,
    usersMonth,
    activeWeek,
    googleUsers,
    planCounts,
    linksTotal,
    linksToday,
    linksWeek,
    viaCounts,
    allClicks,
    clickDays,
    signupDays,
    openReports,
    recent,
    newest,
    topLinkStats,
  ] = await Promise.all([
    UserModel.countDocuments(),
    UserModel.countDocuments({ createdAt: { $gte: todayStart } }),
    UserModel.countDocuments({ createdAt: { $gte: weekAgo } }),
    UserModel.countDocuments({ createdAt: { $gte: monthAgo } }),
    UserModel.countDocuments({ lastLoginAt: { $gte: weekAgo } }),
    UserModel.countDocuments({ googleId: { $type: "string" } }),
    UserModel.aggregate([{ $group: { _id: "$plan", count: { $sum: 1 } } }]),
    LinkModel.countDocuments({ isDeleted: false }),
    LinkModel.countDocuments({ isDeleted: false, createdAt: { $gte: todayStart } }),
    LinkModel.countDocuments({ isDeleted: false, createdAt: { $gte: weekAgo } }),
    LinkModel.aggregate([
      { $match: { isDeleted: false } },
      { $group: { _id: "$createdVia", count: { $sum: 1 } } },
    ]),
    LinkModel.aggregate([{ $group: { _id: null, clicks: { $sum: "$totalClicks" } } }]),
    DailyStatModel.aggregate([
      { $match: { day: { $gte: firstDay } } },
      {
        $group: {
          _id: "$day",
          clicks: { $sum: "$clicks" },
          unique: { $sum: "$uniqueClicks" },
          qr: { $sum: "$qrClicks" },
        },
      },
    ]),
    UserModel.aggregate([
      { $match: { createdAt: { $gte: new Date(`${firstDay}T00:00:00+05:30`) } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "+05:30" } },
          count: { $sum: 1 },
        },
      },
    ]),
    AbuseReportModel.countDocuments({ status: "open" }),
    AuditLogModel.find()
      .sort({ createdAt: -1 })
      .limit(RECENT_ACTIVITY)
      .select("userId action details createdAt")
      .populate("userId", "email")
      .lean(),
    UserModel.find()
      .sort({ createdAt: -1 })
      .limit(NEWEST_USERS)
      .select("email name plan googleId status createdAt lastLoginAt stats")
      .lean(),
    DailyStatModel.aggregate([
      { $match: { day: { $gte: weekFirstDay } } },
      { $group: { _id: "$linkId", clicks: { $sum: "$clicks" } } },
      { $match: { clicks: { $gt: 0 } } },
      { $sort: { clicks: -1 } },
      { $limit: TOP_LINKS },
    ]),
  ]);

  // The short codes and owners of the top links.
  const topLinkDocs = await LinkModel.find({ _id: { $in: topLinkStats.map((s) => s._id) } })
    .select("code domain userId createdVia isDeleted")
    .populate("userId", "email")
    .lean();
  const linkById = new Map(topLinkDocs.map((link) => [String(link._id), link]));

  const countsByKey = (rows) => Object.fromEntries(rows.map((row) => [row._id ?? "unknown", row.count]));
  const clicksByDay = new Map(clickDays.map((row) => [row._id, row]));
  const signupsByDay = countsByKey(signupDays);
  const perDay = days.map((day) => ({
    day,
    signups: signupsByDay[day] ?? 0,
    clicks: clicksByDay.get(day)?.clicks ?? 0,
    unique: clicksByDay.get(day)?.unique ?? 0,
    qr: clicksByDay.get(day)?.qr ?? 0,
  }));
  const sumLast = (n, key) => perDay.slice(-n).reduce((total, row) => total + row[key], 0);

  return {
    generatedAt: now.toISOString(),
    users: {
      total: usersTotal,
      today: usersToday,
      last7Days: usersWeek,
      last30Days: usersMonth,
      loggedInLast7Days: activeWeek,
      withGoogle: googleUsers,
      byPlan: { free: 0, pro: 0, business: 0, ...countsByKey(planCounts) },
    },
    links: {
      total: linksTotal,
      today: linksToday,
      last7Days: linksWeek,
      byWay: { guest: 0, dashboard: 0, api: 0, ...countsByKey(viaCounts) },
    },
    clicks: {
      allTime: allClicks[0]?.clicks ?? 0,
      today: perDay.at(-1).clicks,
      last7Days: sumLast(7, "clicks"),
      qrLast7Days: sumLast(7, "qr"),
    },
    openReports,
    perDay,
    recentActivity: recent.map((entry) => ({
      at: entry.createdAt,
      email: entry.userId?.email ?? "(deleted account)",
      action: entry.action,
      details: entry.details ?? {},
    })),
    newestUsers: newest.map((user) => ({
      email: user.email,
      name: user.name ?? null,
      plan: user.plan,
      google: Boolean(user.googleId),
      status: user.status,
      createdAt: user.createdAt,
      lastLoginAt: user.lastLoginAt ?? null,
      links: user.stats?.totalLinks ?? 0,
      clicks: user.stats?.totalClicks ?? 0,
    })),
    topLinks: topLinkStats.map((stat) => {
      const link = linkById.get(String(stat._id));
      return {
        code: link?.code ?? "(deleted)",
        domain: link?.domain ?? null,
        owner: link?.userId?.email ?? (link?.createdVia === "guest" ? "guest" : "(deleted account)"),
        deleted: Boolean(link?.isDeleted),
        clicksLast7Days: stat.clicks,
      };
    }),
  };
}
