import mongoose from "mongoose";
import { getCurrentUser } from "@/lib/auth";
import { apiError } from "@/lib/errors";
import { checkLink, CHECKS_PER_MINUTE } from "@/lib/linkCheck";
import { fixedWindowLimit, tooManyResponse } from "@/lib/rateLimit";
import { LinkModel } from "@/models/Link";

// Broken-link checker for one of your links (lib/linkCheck.js).
// Same ownership rule as the other link routes: someone else's link is a 404.

// POST /api/links/[id]/check → 200 { ok, status, finalUrl, redirects, ms, checkedAt, error? }
// Opens the link's destination from our server (safely, see lib/linkCheck.js)
// and saves a short summary on the link (Link.health), shown on the link page
// and in Link Guardian. No body. 20 checks a minute per user → 429 + Retry-After.
export async function POST(_request, { params }) {
  const user = await getCurrentUser(); // also connects to MongoDB
  if (!user) return apiError("UNAUTHORIZED", "Please log in", 401);

  // Every check makes real requests to another site, so limit how often.
  const limit = await fixedWindowLimit(`rl:linkcheck:${user._id}`, CHECKS_PER_MINUTE, 60);
  if (!limit.ok) return tooManyResponse(apiError, limit.retryAfter, "Too many checks. Please wait a minute.");

  const { id } = await params;
  const link = mongoose.isValidObjectId(id)
    ? await LinkModel.findOne({ _id: id, userId: user._id, isDeleted: false }).select("longUrl").lean()
    : null;
  if (!link) return apiError("NOT_FOUND", "Link not found", 404);

  const result = await checkLink(link.longUrl);

  await LinkModel.updateOne(
    { _id: link._id },
    {
      $set: {
        health: {
          ok: result.ok,
          status: result.status,
          finalUrl: result.finalUrl,
          redirects: result.redirects,
          error: result.error ?? null,
          checkedAt: new Date(result.checkedAt),
        },
      },
    },
  );

  return Response.json(result);
}
