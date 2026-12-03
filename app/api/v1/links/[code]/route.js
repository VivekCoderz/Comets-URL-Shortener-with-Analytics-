import { requireApiKey, withApiHeaders } from "@/lib/apiKey";
import { apiError } from "@/lib/errors";
import { publicLink } from "@/lib/links";
import { getHitsForLinks, getStatus } from "@/lib/linkStatus";
import { LinkModel } from "@/models/Link";

// GET /api/v1/links/:code   Scope links:read.   →  200 { link }
// Someone else's code is a 404, never a 403, so codes can't be probed.
export async function GET(request, { params }) {
  const auth = await requireApiKey(request, "links:read");
  if (auth.error) return auth.error;

  const { code } = await params;
  const link = await LinkModel.findOne({
    code: String(code).toLowerCase(),
    userId: auth.user._id,
    isDeleted: false,
  }).select("+passwordHash");
  if (!link) return apiError("NOT_FOUND", "Link not found", 404);

  const hits = await getHitsForLinks([link]);
  return withApiHeaders(
    Response.json({ link: { ...publicLink(link), status: getStatus(link, hits.get(link.code) ?? 0) } }),
    auth.headers,
  );
}
