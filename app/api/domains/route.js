import { audit } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { addDomainSchema, publicDomain } from "@/lib/domains";
import { apiError, readJson } from "@/lib/errors";
import { planFor } from "@/lib/plans";
import { firstIssue } from "@/lib/validators";
import { addProjectDomain, readDomainState, vercelConfigured, vercelErrorResponse } from "@/lib/vercelDomains";
import { DomainModel } from "@/models/Domain";

// Custom domains of the logged-in user (lib/domains.js).
//
//   GET  /api/domains               → 200 { domains, limit, enabled }
//   POST /api/domains { hostname }  → 201 { domain }
//        400 VALIDATION_ERROR   not a usable domain name
//        403 PLAN_REQUIRED      the plan has no custom domains (Free)
//        409 DOMAIN_LIMIT_REACHED / DOMAIN_TAKEN / DOMAIN_IN_USE
//        502 VERCEL_ERROR       Vercel refused or did not answer
//        503 DOMAINS_DISABLED   VERCEL_* variables are not set
//   POST   /api/domains/[id]/check  reads the DNS / verification state again
//   DELETE /api/domains/[id]        removes it (./[id]/route.js)

export async function GET() {
  const user = await getCurrentUser(); // also connects to MongoDB
  if (!user) return apiError("UNAUTHORIZED", "Please log in", 401);

  const domains = await DomainModel.find({ userId: user._id }).sort({ createdAt: 1, _id: 1 });
  return Response.json({
    domains: domains.map(publicDomain),
    limit: planFor(user).customDomains ?? 0,
    enabled: vercelConfigured(),
  });
}

export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return apiError("UNAUTHORIZED", "Please log in", 401);
  if (!vercelConfigured()) {
    return apiError("DOMAINS_DISABLED", "Custom domains are not switched on for this site yet.", 503);
  }

  const limit = planFor(user).customDomains ?? 0;
  if (limit <= 0) {
    return apiError("PLAN_REQUIRED", "Custom domains are part of the Pro and Business plans. Upgrade in Plan & billing.", 403);
  }

  const parsed = addDomainSchema.safeParse(await readJson(request));
  if (!parsed.success) return apiError("VALIDATION_ERROR", firstIssue(parsed.error), 400);
  const { hostname } = parsed.data;

  // Count, then create: two requests at the same moment could pass a limit
  // of 3 by one. Adding domains is rare and manual, so we accept that.
  const count = await DomainModel.countDocuments({ userId: user._id });
  if (count >= limit) {
    return apiError("DOMAIN_LIMIT_REACHED", `Your plan allows ${limit} custom domains. Remove one to add another.`, 409);
  }

  // Save first: the unique index on hostname decides who gets a domain when
  // two accounts try at once. Only then ask Vercel.
  let domain;
  try {
    domain = await DomainModel.create({ userId: user._id, hostname });
  } catch (error) {
    if (error?.code === 11000) {
      return apiError("DOMAIN_TAKEN", "This domain is already added to a CometURL account.", 409);
    }
    throw error;
  }

  try {
    await addProjectDomain(hostname);
  } catch (error) {
    await DomainModel.deleteOne({ _id: domain._id });
    return vercelErrorResponse(error);
  }

  // Read what the owner has to set up. If this fails the domain is still
  // added; the page's "Check again" reads it later.
  try {
    Object.assign(domain, await readDomainState(hostname), { lastCheckedAt: new Date() });
    await domain.save();
  } catch (error) {
    console.warn(`[domains] could not read ${hostname} from Vercel: ${error?.message ?? error}`);
  }

  await audit(user._id, "domain.added", { hostname }, request);
  return Response.json({ domain: publicDomain(domain) }, { status: 201 });
}
