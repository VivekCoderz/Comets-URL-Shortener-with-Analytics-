import { audit } from "@/lib/audit";
import { connectDB } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { apiError } from "@/lib/errors";
import { PLANS } from "@/lib/plans";
import { applyPlanState, verifyWebhookSignature } from "@/lib/razorpay";
import { UserModel } from "@/models/User";

const ACTIVATE_EVENTS = new Set(["subscription.activated", "subscription.charged", "subscription.resumed"]);
const DOWNGRADE_EVENTS = new Set(["subscription.cancelled", "subscription.halted", "subscription.completed"]);

// POST /api/billing/razorpay/webhook
// Confirms Razorpay subscription lifecycle events server-side using HMAC-SHA256
// verification on the exact raw body. Never trusts client-side plan switches.
export async function POST(request) {
  const secret = getEnv().RAZORPAY_WEBHOOK_SECRET;
  if (!secret) {
    return apiError("NOT_CONFIGURED", "RAZORPAY_WEBHOOK_SECRET is not set on the server", 503);
  }

  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  if (!verifyWebhookSignature(rawBody, signature, secret)) {
    return apiError("INVALID_SIGNATURE", "Webhook signature verification failed", 401);
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return apiError("INVALID_PAYLOAD", "Webhook body is not valid JSON", 400);
  }

  const event = payload?.event;
  const subscription = payload?.payload?.subscription?.entity;
  if (!event || !subscription?.id) {
    return Response.json({ ok: true, ignored: true });
  }

  await connectDB();
  const notes = subscription.notes ?? {};
  const user =
    (notes.userId ? await UserModel.findById(notes.userId) : null) ||
    (await UserModel.findOne({ razorpaySubscriptionId: subscription.id }));
  if (!user) {
    return Response.json({ ok: true, ignored: true, reason: "user_not_found" });
  }

  const periodEnd = subscription.current_end ? new Date(subscription.current_end * 1000) : null;

  if (ACTIVATE_EVENTS.has(event)) {
    const requestedPlan = notes.plan && PLANS[notes.plan] && PLANS[notes.plan].priceInr > 0 ? notes.plan : user.plan;
    const planId = requestedPlan === "free" ? "pro" : requestedPlan;
    const billingCycle = notes.billingCycle === "annual" ? "annual" : "monthly";
    const from = user.plan;
    await applyPlanState(user, {
      planId,
      billingCycle,
      planExpiresAt: periodEnd,
      subscriptionId: subscription.id,
      customerId: subscription.customer_id ?? user.razorpayCustomerId ?? null,
    });
    await audit(user._id, "plan.changed", { from, to: planId, via: "razorpay", event });
    return Response.json({ ok: true, plan: planId, event });
  }

  if (DOWNGRADE_EVENTS.has(event)) {
    const from = user.plan;
    await applyPlanState(user, {
      planId: "free",
      billingCycle: null,
      planExpiresAt: null,
      subscriptionId: subscription.id,
    });
    await audit(user._id, "plan.changed", { from, to: "free", via: "razorpay", event });
    return Response.json({ ok: true, plan: "free", event });
  }

  return Response.json({ ok: true, ignored: true, event });
}
