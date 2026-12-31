import { createHmac, timingSafeEqual } from "node:crypto";
import { getEnv } from "@/lib/env";
import { PLANS } from "@/lib/plans";
import { ApiKeyModel } from "@/models/ApiKey";

// Optional Razorpay subscription billing helper (pure Node fetch + crypto,
// zero extra npm packages). All routes stay safely off (503 NOT_CONFIGURED)
// until RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET are set.

const API_BASE = "https://api.razorpay.com/v1";
const TIMEOUT_MS = 10_000;

export function razorpayConfigured() {
  const env = getEnv();
  return Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET && env.RAZORPAY_WEBHOOK_SECRET);
}

// Maps ("pro" | "business", "monthly" | "annual") → Razorpay plan ID from env.
export function razorpayPlanId(planId, billingCycle = "monthly") {
  const env = getEnv();
  const table = {
    pro: {
      monthly: env.RAZORPAY_PLAN_PRO_MONTHLY,
      annual: env.RAZORPAY_PLAN_PRO_ANNUAL,
    },
    business: {
      monthly: env.RAZORPAY_PLAN_BUSINESS_MONTHLY,
      annual: env.RAZORPAY_PLAN_BUSINESS_ANNUAL,
    },
  };
  return table[planId]?.[billingCycle] ?? null;
}

// Constant-time HMAC-SHA256 verification for Razorpay webhooks.
// Never pass parsed/re-serialized JSON — pass the exact raw request body text.
export function verifyWebhookSignature(rawBody, signature, secret) {
  if (!rawBody || !signature || !secret) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(String(signature), "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

// Creates a Razorpay subscription and returns the API payload (includes short_url / id).
export async function createRazorpaySubscription({ planId, billingCycle, user }) {
  const env = getEnv();
  const rzpPlanId = razorpayPlanId(planId, billingCycle);
  if (!rzpPlanId) {
    throw new Error(`Razorpay plan ID is not configured for ${planId} (${billingCycle})`);
  }

  const auth = Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString("base64");
  const res = await fetch(`${API_BASE}/subscriptions`, {
    method: "POST",
    headers: {
      authorization: `Basic ${auth}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      plan_id: rzpPlanId,
      total_count: billingCycle === "annual" ? 10 : 120,
      customer_notify: 1,
      notes: {
        userId: String(user._id),
        email: user.email,
        plan: planId,
        billingCycle,
      },
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = data?.error?.description ?? `Razorpay answered ${res.status}`;
    throw Object.assign(new Error(message), { status: res.status, code: data?.error?.code });
  }
  return data;
}

// Applies a plan change to a user and syncs dailyLinkLimit + API key rate limits.
export async function applyPlanState(
  user,
  { planId, billingCycle = null, planExpiresAt = null, subscriptionId = undefined, customerId = undefined },
) {
  const plan = PLANS[planId] ?? PLANS.free;
  user.plan = plan.id;
  user.dailyLinkLimit = plan.dailyLinks;
  user.billingCycle = plan.id === "free" ? null : billingCycle;
  user.planExpiresAt = plan.id === "free" ? null : planExpiresAt;
  if (subscriptionId !== undefined) user.razorpaySubscriptionId = subscriptionId;
  if (customerId !== undefined) user.razorpayCustomerId = customerId;
  await user.save();

  await ApiKeyModel.updateMany(
    { userId: user._id, revokedAt: null },
    { $set: { rateLimitPerMin: plan.apiPerMinute } },
  );
  return plan;
}
