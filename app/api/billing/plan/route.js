import { audit } from "@/lib/audit";
import { z } from "zod";
import { getCurrentUser, publicUser } from "@/lib/auth";
import { apiError, readJson } from "@/lib/errors";
import { PLANS } from "@/lib/plans";
import { firstIssue } from "@/lib/validators";
import { ApiKeyModel } from "@/models/ApiKey";

// POST /api/billing/plan  { plan: "free" | "pro" }  →  200 { user }   (PRD FR-15)
//
// TEST MODE: there is no payment provider yet (PRD Q11), so switching plans is
// free and instant. When payments are added, this route is what the payment
// webhook calls after a successful payment, and the pricing page sends the
// user to the checkout instead of calling it directly.
//
// Switching updates every limit that depends on the plan at once:
//   - user.dailyLinkLimit (the daily link limit reads it on every create)
//   - rateLimitPerMin on the user's working API keys
const planSchema = z.object({
  plan: z.enum(Object.keys(PLANS), { error: "plan must be free or pro" }),
});

export async function POST(request) {
  const user = await getCurrentUser(); // also connects to MongoDB
  if (!user) return apiError("UNAUTHORIZED", "Please log in", 401);

  const parsed = planSchema.safeParse(await readJson(request));
  if (!parsed.success) return apiError("VALIDATION_ERROR", firstIssue(parsed.error), 400);
  const plan = PLANS[parsed.data.plan];

  // Pro isn't on sale yet (lib/plans.js). Someone already on it keeps it.
  if (plan.comingSoon && user.plan !== plan.id) {
    return apiError("COMING_SOON", `${plan.name} is coming soon. You'll be able to upgrade once payments are live.`, 403);
  }

  if (user.plan !== plan.id) await audit(user._id, "plan.changed", { from: user.plan, to: plan.id }, request);
  user.plan = plan.id;
  user.dailyLinkLimit = plan.dailyLinks;
  await user.save();
  await ApiKeyModel.updateMany(
    { userId: user._id, revokedAt: null },
    { $set: { rateLimitPerMin: plan.apiPerMinute } },
  );

  return Response.json({ user: publicUser(user), testMode: true });
}
