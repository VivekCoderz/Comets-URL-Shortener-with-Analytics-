import mongoose from "mongoose";
import { audit } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { forgetDomainOwner, publicDomain } from "@/lib/domains";
import { apiError } from "@/lib/errors";
import { deleteLinkCache } from "@/lib/linkCache";
import { removeProjectDomain, vercelErrorResponse } from "@/lib/vercelDomains";
import { DomainModel } from "@/models/Domain";
import { LinkModel } from "@/models/Link";

// DELETE /api/domains/[id]  →  200 { domain }
// Takes the domain off Vercel and off the account. Links that used it go
// back to the main site address when that alias is free there.
// Someone else's domain is a 404, like links and API keys.
export async function DELETE(request, { params }) {
  const user = await getCurrentUser(); // also connects to MongoDB
  if (!user) return apiError("UNAUTHORIZED", "Please log in", 401);

  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return apiError("NOT_FOUND", "Domain not found", 404);
  const domain = await DomainModel.findOne({ _id: id, userId: user._id });
  if (!domain) return apiError("NOT_FOUND", "Domain not found", 404);

  try {
    await removeProjectDomain(domain.hostname);
  } catch (error) {
    return vercelErrorResponse(error);
  }

  await DomainModel.deleteOne({ _id: domain._id });
  const domainLinks = await LinkModel.find({ userId: user._id, domain: domain.hostname }).select("_id code").lean();
  for (const link of domainLinks) {
    try {
      await LinkModel.updateOne({ _id: link._id }, { $set: { domain: null } });
    } catch (error) {
      // Main site already has this code: keep the link intact rather than failing delete.
      if (error?.code !== 11000) throw error;
    }
    await Promise.all([
      deleteLinkCache(link.code, domain.hostname).catch(() => {}),
      deleteLinkCache(link.code, null).catch(() => {}),
    ]);
  }
  forgetDomainOwner(domain.hostname);
  await audit(user._id, "domain.removed", { hostname: domain.hostname }, request);
  return Response.json({ domain: publicDomain(domain) });
}
