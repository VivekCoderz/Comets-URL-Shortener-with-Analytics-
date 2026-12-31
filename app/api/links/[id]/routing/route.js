import { audit } from "@/lib/audit";
import mongoose from "mongoose";
import { getCurrentUser } from "@/lib/auth";
import { apiError, readJson } from "@/lib/errors";
import { deleteLinkCache } from "@/lib/linkCache";
import { compactRouting, routingSchema, routingUrls } from "@/lib/routing";
import { fixedWindowLimit, tooManyResponse } from "@/lib/rateLimit";
import { checkUrlSafety, UNSAFE_URL_MESSAGE } from "@/lib/safeBrowsing";
import { firstIssue } from "@/lib/validators";
import { ClickModel } from "@/models/Click";
import { LinkModel } from "@/models/Link";

// Smart routing for one of your links (lib/routing.js).
// Same ownership rule as the other link routes: someone else's link is a 404.

async function findOwnLink(id, user) {
  if (!mongoose.isValidObjectId(id)) return null;
  return LinkModel.findOne({ _id: id, userId: user._id, isDeleted: false });
}

// Real A/B results: clicks per variant from the raw clicks (kept 180 days),
// without bots and refreshes, like every other count.
async function variantClicks(linkId) {
  const rows = await ClickModel.aggregate([
    { $match: { linkId, variant: { $exists: true }, isBot: false, isRefresh: false } },
    { $group: { _id: "$variant", clicks: { $sum: 1 }, visitors: { $addToSet: "$visitorHash" } } },
    { $project: { _id: 0, variant: "$_id", clicks: 1, uniqueVisitors: { $size: "$visitors" } } },
    { $sort: { variant: 1 } },
  ]);
  return rows;
}

// GET /api/links/[id]/routing → { routing, variantClicks: [{ variant, clicks, uniqueVisitors }] }
export async function GET(_request, { params }) {
  const user = await getCurrentUser();
  if (!user) return apiError("UNAUTHORIZED", "Please log in", 401);
  const { id } = await params;
  const link = await findOwnLink(id, user);
  if (!link) return apiError("NOT_FOUND", "Link not found", 404);

  return Response.json({ routing: compactRouting(link.routing), variantClicks: await variantClicks(link._id) });
}

// PUT /api/links/[id]/routing  { rules?, variants?, fallbackUrl?, activatesAt? }  →  200 { routing }
// Replaces the whole setup (send {} to turn smart routing off). Every URL gets
// the same checks as a link's main URL: valid, not our own site, and Google
// Safe Browsing → 422 if one is flagged (nothing is saved then).
// At most 10 saves a minute per user → 429 RATE_LIMITED with Retry-After.
export async function PUT(request, { params }) {
  const user = await getCurrentUser();
  if (!user) return apiError("UNAUTHORIZED", "Please log in", 401);

  // Each save can ask the safety check about up to 15 URLs, so one user
  // may save at most 10 times a minute (security fix): 429 RATE_LIMITED after that.
  const limit = await fixedWindowLimit(`rl:routing:${user._id}`, 10, 60);
  if (!limit.ok) return tooManyResponse(apiError, limit.retryAfter);

  const parsed = routingSchema.safeParse(await readJson(request));
  if (!parsed.success) return apiError("VALIDATION_ERROR", firstIssue(parsed.error), 400);

  const { id } = await params;
  const link = await findOwnLink(id, user);
  if (!link) return apiError("NOT_FOUND", "Link not found", 404);

  const statuses = await Promise.all(routingUrls(parsed.data).map((url) => checkUrlSafety(url)));
  if (statuses.includes("unsafe")) return apiError("UNSAFE_URL", UNSAFE_URL_MESSAGE, 422);

  link.routing = parsed.data;
  await link.save();
  await audit(
    user._id,
    "link.routing_updated",
    { code: link.code, rules: parsed.data.rules.length, variants: parsed.data.variants.length },
    request,
  );
  // The redirect reads the cached copy: drop it so the next click uses the new setup.
  const domainsToClear = new Set([null, link.domain ?? null]);
  await Promise.all([...domainsToClear].map((d) => deleteLinkCache(link.code, d)));

  return Response.json({ routing: compactRouting(link.routing) });
}
