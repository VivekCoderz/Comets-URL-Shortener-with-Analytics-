import { z } from "zod";
import { publicAudit } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { apiError } from "@/lib/errors";
import { AuditLogModel } from "@/models/AuditLog";

// GET /api/audit?before=<ISO date>  →  { entries, nextBefore }
// The logged-in user's own activity, newest first, 50 at a time.
// `before` = the createdAt of the last entry shown (from nextBefore).
const querySchema = z.object({ before: z.iso.datetime({ offset: true }).optional() });
const PAGE = 50;

export async function GET(request) {
  const user = await getCurrentUser(); // also connects to MongoDB
  if (!user) return apiError("UNAUTHORIZED", "Please log in", 401);

  const parsed = querySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return apiError("VALIDATION_ERROR", "before must be a date and time", 400);

  const filter = { userId: user._id, ...(parsed.data.before ? { createdAt: { $lt: new Date(parsed.data.before) } } : {}) };
  const entries = await AuditLogModel.find(filter).sort({ createdAt: -1 }).limit(PAGE + 1).lean();
  const page = entries.slice(0, PAGE);

  return Response.json({
    entries: page.map(publicAudit),
    nextBefore: entries.length > PAGE ? page.at(-1).createdAt.toISOString() : null,
  });
}
