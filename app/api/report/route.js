import { z } from "zod";
import { connectDB } from "@/lib/db";
import { apiError, readJson } from "@/lib/errors";
import { codeFromInput } from "@/lib/links";
import { clientIp, fixedWindowLimit, hashIp, tooManyResponse } from "@/lib/rateLimit";
import { AbuseReportModel, REPORT_REASONS } from "@/models/AbuseReport";
import { LinkModel } from "@/models/Link";

// POST /api/report  { link, reason, details? }  →  201 { ok: true }
// Anyone (no login) can report a short link as harmful. `link` is the short
// URL or just its code. The report goes to the link owner's Guardian page;
// nothing is blocked automatically, because reports alone can be abused.
//
// Limits: 5 reports per person (hashed IP) per hour, and one per person per
// link (a repeat answers 201 too, so it can't be used to probe).
const REPORTS_PER_HOUR = 5;

const reportSchema = z.object({
  link: z.string().trim().min(1, "Enter the short link").max(300),
  reason: z.enum(REPORT_REASONS, { error: "Pick a reason" }),
  details: z.string().trim().max(500, "Keep the details under 500 characters").optional(),
});

export async function POST(request) {
  const parsed = reportSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", parsed.error.issues[0].message, 400);
  }

  const ipHash = hashIp(clientIp(request));
  const limit = await fixedWindowLimit(`report:${ipHash}`, REPORTS_PER_HOUR, 60 * 60);
  if (!limit.ok) {
    return tooManyResponse(apiError, limit.retryAfter, "Too many reports. Please try again in an hour.");
  }

  const code = codeFromInput(parsed.data.link);
  await connectDB();
  const link = code ? await LinkModel.findOne({ code, isDeleted: false }).select("_id code") : null;
  if (!link) return apiError("NOT_FOUND", "We couldn't find that short link", 404);

  try {
    await AbuseReportModel.create({
      linkId: link._id,
      code: link.code,
      reason: parsed.data.reason,
      details: parsed.data.details || undefined,
      ipHash,
    });
    await LinkModel.updateOne({ _id: link._id }, { $inc: { reportCount: 1 } });
  } catch (error) {
    if (error?.code !== 11000) throw error; // 11000 = already reported by this person
  }

  return Response.json({ ok: true }, { status: 201 });
}
