import { z } from "zod";
import { audit } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { apiError, readJson } from "@/lib/errors";
import { createRazorpaySubscription, razorpayConfigured, razorpayPlanId } from "@/lib/razorpay";
import { firstIssue } from "@/lib/validators";

const subscribeSchema = z.object({
  plan: z.enum(["pro", "business"], { error: "plan must be pro or business" }),
  billingCycle: z.enum(["monthly", "annual"]).default("monthly"),
});

// POST /api/billing/razorpay/subscribe  { plan, billingCycle? }
// Creates a Razorpay subscription and returns its id + hosted checkout URL.
// Answers 503 NOT_CONFIGURED until RAZORPAY_* environment variables are set.
export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return apiError("UNAUTHORIZED", "Please log in", 401);

  if (!razorpayConfigured()) {
    return apiError(
      "NOT_CONFIGURED",
      "Online checkout is not configured yet. Set RAZORPAY_* keys on the server first.",
      503,
    );
  }

  const parsed = subscribeSchema.safeParse(await readJson(request));
  if (!parsed.success) return apiError("VALIDATION_ERROR", firstIssue(parsed.error), 400);
  const { plan, billingCycle } = parsed.data;

  if (!razorpayPlanId(plan, billingCycle)) {
    return apiError(
      "NOT_CONFIGURED",
      `Razorpay plan ID is not configured for ${plan} (${billingCycle}).`,
      503,
    );
  }

  try {
    const subscription = await createRazorpaySubscription({ planId: plan, billingCycle, user });
    await audit(user._id, "billing.subscription_created", { plan, billingCycle, subscriptionId: subscription.id }, request);
    return Response.json({
      subscriptionId: subscription.id,
      status: subscription.status,
      shortUrl: subscription.short_url ?? null,
    });
  } catch (error) {
    console.error("[razorpay] subscribe failed:", error?.message ?? error);
    return apiError("PAYMENT_ERROR", error?.message ?? "Could not start subscription checkout", 502);
  }
}
