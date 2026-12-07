import mongoose from "mongoose";
import { getCurrentUser } from "@/lib/auth";
import { apiError } from "@/lib/errors";
import { linkAnalytics } from "@/lib/linkService";
import { analyticsDays, groupDaily } from "@/lib/stats";
import { analyticsQuerySchema, firstIssue } from "@/lib/validators";
import { LinkModel } from "@/models/Link";

// GET /api/links/[id]/analytics?range=7|30|90   (board task CMT-26)
//     or ?from=2026-11-01&to=2026-11-30          (custom range, max 365 days)
//     plus ?group=day|week|month                 (the clicks chart, default day)
// Used by the link details page (Imran, Screen 08).
//
// Reads only the DailyStat documents (one per day), never the raw clicks, so
// even a year is at most 365 small documents.
//
// 200 {
//   range: 7, from: "2026-11-06", to: "2026-11-12",          // Indian days, today included
//   totals: { clicks, uniqueClicks, qrClicks, refreshes },
//   daily: [{ day: "2026-11-06", clicks: 0 }, …],            // every day, 0 if no clicks
//   breakdowns: { country, referrer, device, browser, os },  // e.g. referrer: { "instagram.com": 5, Direct: 2 }
//   group: "week",
//   series: [{ start: "2026-11-06", end: "2026-11-08", clicks: 4 }, …]  // daily, added up by group
// }
// `range` is the number of days, also for a custom range.
export async function GET(request, { params }) {
  const user = await getCurrentUser(); // also connects to MongoDB
  if (!user) return apiError("UNAUTHORIZED", "Please log in", 401);

  const query = analyticsQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!query.success) return apiError("VALIDATION_ERROR", firstIssue(query.error), 400);

  // Same ownership rule as PATCH/DELETE (CMT-15): someone else's link is a
  // 404, not a 403, so nobody can find out which link ids exist.
  const { id } = await params; // in Next.js 16, params is a Promise
  const link = mongoose.isValidObjectId(id)
    ? await LinkModel.findOne({ _id: id, userId: user._id, isDeleted: false }, { _id: 1 }).lean()
    : null;
  if (!link) return apiError("NOT_FOUND", "Link not found", 404);

  const summary = await linkAnalytics(link._id, analyticsDays(query.data));
  const { group } = query.data;
  return Response.json({ ...summary, group, series: groupDaily(summary.daily, group) });
}
