import mongoose from "mongoose";
import { getCurrentUser } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { apiError } from "@/lib/errors";
import { planFor } from "@/lib/plans";
import { analyticsDays, decodeReferrer } from "@/lib/stats";
import { analyticsQuerySchema, firstIssue } from "@/lib/validators";
import { DailyStatModel } from "@/models/DailyStat";
import { LinkModel } from "@/models/Link";

// GET /api/links/[id]/analytics/export?range=7|30|90  →  text/csv download
//     or ?from=2026-11-01&to=2026-11-30 (the custom range chosen on the page)
// A Pro and Business feature (csvExport in lib/plans.js). Two parts in one file:
//   1. one row per Indian day: clicks, unique visitors, QR scans, refreshes
//   2. the breakdowns: dimension, value, clicks
// Same ownership rule as everywhere: someone else's link is a 404.
export async function GET(request, { params }) {
  const user = await getCurrentUser(); // also connects to MongoDB
  if (!user) return apiError("UNAUTHORIZED", "Please log in", 401);
  if (!planFor(user).csvExport) {
    return apiError(
      "PLAN_REQUIRED",
      "CSV export is part of the Pro and Business plans (free until 31 Dec 2026 in our launch offer). See Plan & billing.",
      403,
    );
  }

  // Same query rules as the analytics page, so the file has the same days.
  const query = analyticsQuerySchema.safeParse(
    Object.fromEntries(new URL(request.url).searchParams),
  );
  if (!query.success)
    return apiError("VALIDATION_ERROR", firstIssue(query.error), 400);

  const { id } = await params;
  const link = mongoose.isValidObjectId(id)
    ? await LinkModel.findOne(
        { _id: id, userId: user._id, isDeleted: false },
        { _id: 1, code: 1 },
      ).lean()
    : null;
  if (!link) return apiError("NOT_FOUND", "Link not found", 404);

  const days = analyticsDays(query.data);
  const stats = await DailyStatModel.find({
    linkId: link._id,
    day: { $gte: days[0], $lte: days.at(-1) },
  }).lean();
  const byDay = new Map(stats.map((stat) => [stat.day, stat]));

  const rows = [["day", "clicks", "unique_visitors", "qr_scans", "refreshes"]];
  for (const day of days) {
    const stat = byDay.get(day) ?? {};
    rows.push([
      day,
      stat.clicks ?? 0,
      stat.uniqueClicks ?? 0,
      stat.qrClicks ?? 0,
      stat.refreshes ?? 0,
    ]);
  }

  rows.push([], ["dimension", "value", "clicks"]);
  const dimensions = [
    ["country", "byCountry"],
    ["referrer", "byReferrer", decodeReferrer],
    ["device", "byDevice"],
    ["browser", "byBrowser"],
    ["os", "byOs"],
  ];
  for (const [name, field, decode = (key) => key] of dimensions) {
    const totals = new Map();
    for (const stat of stats) {
      for (const [key, count] of Object.entries(stat[field] ?? {})) {
        const value = decode(key);
        totals.set(value, (totals.get(value) ?? 0) + count);
      }
    }
    for (const [value, count] of [...totals].sort((a, b) => b[1] - a[1]))
      rows.push([name, value, count]);
  }

  // "7d" for the buttons, "2026-11-01-to-2026-11-30" for a custom range.
  const fileRange = query.data.from
    ? `${days[0]}-to-${days.at(-1)}`
    : `${days.length}d`;
  return new Response(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="comets-${link.code}-${fileRange}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
