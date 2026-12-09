import mongoose from "mongoose";
import { getCurrentUser } from "@/lib/auth";
import { forgetDomainOwner, publicDomain } from "@/lib/domains";
import { apiError } from "@/lib/errors";
import { fixedWindowLimit, tooManyResponse } from "@/lib/rateLimit";
import { readDomainState, vercelErrorResponse } from "@/lib/vercelDomains";
import { DomainModel } from "@/models/Domain";

// POST /api/domains/[id]/check  →  200 { domain }
// The "Check again" button: asks Vercel whether the TXT / DNS records are
// there now and saves the new status. DNS changes can take a while to show.
const CHECKS_PER_MINUTE = 10;

export async function POST(request, { params }) {
  const user = await getCurrentUser(); // also connects to MongoDB
  if (!user) return apiError("UNAUTHORIZED", "Please log in", 401);

  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return apiError("NOT_FOUND", "Domain not found", 404);
  const domain = await DomainModel.findOne({ _id: id, userId: user._id });
  if (!domain) return apiError("NOT_FOUND", "Domain not found", 404);

  // Each check is three Vercel calls: keep one account from using up our quota.
  const limit = await fixedWindowLimit(`domaincheck:${user._id}`, CHECKS_PER_MINUTE, 60);
  if (!limit.ok) return tooManyResponse(apiError, limit.retryAfter, "Too many checks. Please wait a minute.");

  try {
    Object.assign(domain, await readDomainState(domain.hostname), { lastCheckedAt: new Date() });
  } catch (error) {
    return vercelErrorResponse(error);
  }
  await domain.save();
  forgetDomainOwner(domain.hostname);
  return Response.json({ domain: publicDomain(domain) });
}
