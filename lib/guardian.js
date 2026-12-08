import { riskFields } from "@/lib/riskScore";
import { publicLink } from "@/lib/links";
import { AbuseReportModel } from "@/models/AbuseReport";
import { LinkModel } from "@/models/Link";

// Link Guardian for the dashboard: how risky are this user's links, and has
// anyone reported one? Every number here comes from the user's real links.

// Score links saved before Link Guardian existed (no risk yet), a batch at a
// time, so the page never shows them as "unknown".
async function scoreMissing(userId, max = 500) {
  const missing = await LinkModel.find({ userId, isDeleted: false, "risk.level": { $exists: false } })
    .select("_id longUrl safetyStatus")
    .limit(max)
    .lean();
  if (missing.length === 0) return 0;
  await LinkModel.bulkWrite(
    missing.map((link) => ({
      updateOne: { filter: { _id: link._id }, update: { $set: { risk: riskFields(link.longUrl, link.safetyStatus) } } },
    })),
  );
  return missing.length;
}

// → { summary: { total, low, medium, high, unsafe, reported }, risky: [link], reports: [report], broken: [link] }
export async function guardianOverview(userId) {
  await scoreMissing(userId);
  const mine = { userId, isDeleted: false };

  const [levels, unsafe, reported, risky, linkIds, broken] = await Promise.all([
    LinkModel.aggregate([{ $match: mine }, { $group: { _id: "$risk.level", n: { $sum: 1 } } }]),
    LinkModel.countDocuments({ ...mine, safetyStatus: "unsafe" }),
    LinkModel.countDocuments({ ...mine, reportCount: { $gt: 0 } }),
    LinkModel.find({ ...mine, $or: [{ "risk.score": { $gt: 0 } }, { reportCount: { $gt: 0 } }] })
      .sort({ "risk.score": -1, reportCount: -1, createdAt: -1 })
      .limit(25)
      .lean(),
    LinkModel.find(mine).distinct("_id"),
    // Links whose last broken-link check (lib/linkCheck.js) failed.
    LinkModel.find({ ...mine, "health.ok": false })
      .sort({ "health.checkedAt": -1 })
      .limit(25)
      .select("code longUrl health")
      .lean(),
  ]);

  const reports = await AbuseReportModel.find({ linkId: { $in: linkIds } })
    .sort({ createdAt: -1 })
    .limit(20)
    .select("code reason details status createdAt")
    .lean();

  const count = Object.fromEntries(levels.map((row) => [row._id ?? "low", row.n]));
  return {
    summary: {
      total: levels.reduce((sum, row) => sum + row.n, 0),
      low: count.low ?? 0,
      medium: count.medium ?? 0,
      high: count.high ?? 0,
      unsafe,
      reported,
    },
    risky: risky.map(publicLink),
    broken: broken.map((link) => ({
      id: String(link._id),
      code: link.code,
      longUrl: link.longUrl,
      health: {
        ok: false,
        status: link.health.status ?? null,
        finalUrl: link.health.finalUrl ?? link.longUrl,
        redirects: link.health.redirects ?? 0,
        error: link.health.error ?? null,
        checkedAt: link.health.checkedAt ?? null,
      },
    })),
    reports: reports.map((r) => ({
      id: String(r._id),
      code: r.code,
      reason: r.reason,
      details: r.details ?? null,
      status: r.status,
      createdAt: r.createdAt,
    })),
  };
}

// Score every link again (after the rules change, or on request). → number scored
export async function rescanLinks(userId, max = 2000) {
  const links = await LinkModel.find({ userId, isDeleted: false })
    .select("_id longUrl safetyStatus")
    .limit(max)
    .lean();
  if (links.length === 0) return 0;
  await LinkModel.bulkWrite(
    links.map((link) => ({
      updateOne: { filter: { _id: link._id }, update: { $set: { risk: riskFields(link.longUrl, link.safetyStatus) } } },
    })),
  );
  return links.length;
}
