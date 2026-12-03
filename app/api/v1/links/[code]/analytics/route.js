import { requireApiKey, withApiHeaders } from "@/lib/apiKey";
import { apiError } from "@/lib/errors";
import { linkAnalytics } from "@/lib/linkService";
import { analyticsRangeSchema, firstIssue } from "@/lib/validators";
import { LinkModel } from "@/models/Link";

// GET /api/v1/links/:code/analytics?range=7|30|90   Scope analytics:read.
// Same answer as the dashboard analytics route: totals, a daily series with
// every day filled in, and breakdowns by country, referrer, device, browser, OS.
export async function GET(request, { params }) {
  const auth = await requireApiKey(request, "analytics:read");
  if (auth.error) return auth.error;

  const range = analyticsRangeSchema.safeParse(new URL(request.url).searchParams.get("range") ?? undefined);
  if (!range.success) return apiError("VALIDATION_ERROR", firstIssue(range.error), 400);

  const { code } = await params;
  const link = await LinkModel.findOne(
    { code: String(code).toLowerCase(), userId: auth.user._id, isDeleted: false },
    { _id: 1, code: 1 },
  ).lean();
  if (!link) return apiError("NOT_FOUND", "Link not found", 404);

  return withApiHeaders(
    Response.json({ code: link.code, ...(await linkAnalytics(link._id, range.data)) }),
    auth.headers,
  );
}
