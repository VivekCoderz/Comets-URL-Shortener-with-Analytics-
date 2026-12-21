import { audit } from "@/lib/audit";
import { z } from "zod";
import { getCurrentUser, publicUser } from "@/lib/auth";
import { apiError, readJson } from "@/lib/errors";
import { canJoinPaidPlan, offerPhase, PLANS } from "@/lib/plans";
import { firstIssue } from "@/lib/validators";
import { ApiKeyModel } from "@/models/ApiKey";

// POST /api/billing/plan  { plan: "free" | "pro" | "business" }  →  200 { user }   (PRD FR-15)
//
// LAUNCH OFFER (dates in lib/plans.js, OFFER): there is no payment provider
// yet (PRD Q11). Until 31 Dec 2026 switching to Pro or Business is free and
// instant. After that nobody can move onto a paid plan until checkout is live
// (CHECKOUT_COMING_SOON); accounts already on one keep it. When payments are
// added, this route is what the payment webhook calls after a successful
// payment, and the pricing page sends the user to the checkout instead.
//
// The free launch offer is only for accounts that signed in with Google
// (Google checked the email). Password sign-ups have no email check, so
// without this rule anyone could make spam accounts with free Pro or Business.
// Users already on a plan keep it, and switching to Free always works.
//
// Switching updates every limit that depends on the plan at once:
//   - user.dailyLinkLimit (the daily link limit reads it on every create)
//   - rateLimitPerMin on the user's working API keys
const planSchema = z.object({
  plan: z.enum(Object.keys(PLANS), { error: `plan must be one of: ${Object.keys(PLANS).join(", ")}` }),
});

export async function POST(request) {
  const user = await getCurrentUser(); // also connects to MongoDB
  if (!user) return apiError("UNAUTHORIZED", "Please log in", 401);

  const parsed = planSchema.safeParse(await readJson(request));
  if (!parsed.success) return apiError("VALIDATION_ERROR", firstIssue(parsed.error), 400);
  const plan = PLANS[parsed.data.plan];

  // Moving onto a paid plan you don't have yet (see the note at the top).
  if (plan.priceInr > 0 && user.plan !== plan.id) {
    const phase = offerPhase(Date.now()); // per request, so the date switch needs no redeploy
    if (!canJoinPaidPlan(phase)) {
      return apiError(
        "CHECKOUT_COMING_SOON",
        `The launch offer ended on 31 Dec 2026. Paying for ${plan.name} opens soon.`,
        403,
      );
    }
    if (phase === "launch" && !user.googleId) {
      return apiError("GOOGLE_REQUIRED", `Sign in with Google to unlock ${plan.name} free`, 403);
    }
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
