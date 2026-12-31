import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { verifyWebhookSignature, razorpayPlanId, razorpayConfigured } = await import("@/lib/razorpay");

const WEBHOOK_SECRET = "test_webhook_secret_123456";

function sign(rawBody, secret = WEBHOOK_SECRET) {
  return createHmac("sha256", secret).update(rawBody).digest("hex");
}

beforeEach(() => {
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;
  delete process.env.RAZORPAY_WEBHOOK_SECRET;
  delete process.env.RAZORPAY_PLAN_PRO_MONTHLY;
  delete process.env.RAZORPAY_PLAN_PRO_ANNUAL;
  vi.resetModules();
});

describe("Razorpay helpers", () => {
  it("reports unconfigured when keys are missing", () => {
    expect(razorpayConfigured()).toBe(false);
    process.env.RAZORPAY_KEY_ID = "rzp_test_123";
    process.env.RAZORPAY_KEY_SECRET = "secret_123";
    process.env.RAZORPAY_WEBHOOK_SECRET = WEBHOOK_SECRET;
    expect(razorpayConfigured()).toBe(true);
  });

  it("maps plan + billingCycle to configured plan IDs", () => {
    process.env.RAZORPAY_PLAN_PRO_MONTHLY = "plan_pro_m";
    process.env.RAZORPAY_PLAN_PRO_ANNUAL = "plan_pro_y";
    expect(razorpayPlanId("pro", "monthly")).toBe("plan_pro_m");
    expect(razorpayPlanId("pro", "annual")).toBe("plan_pro_y");
    expect(razorpayPlanId("business", "monthly")).toBeNull();
  });

  it("verifies HMAC-SHA256 webhook signatures in constant time", () => {
    const raw = JSON.stringify({ event: "subscription.activated" });
    expect(verifyWebhookSignature(raw, sign(raw), WEBHOOK_SECRET)).toBe(true);
    expect(verifyWebhookSignature(raw, sign(raw, "wrong"), WEBHOOK_SECRET)).toBe(false);
    expect(verifyWebhookSignature(raw, "bad-sig", WEBHOOK_SECRET)).toBe(false);
    expect(verifyWebhookSignature("", sign(""), WEBHOOK_SECRET)).toBe(false);
  });
});

describe("POST /api/billing/razorpay/webhook", () => {
  it("returns 503 when RAZORPAY_WEBHOOK_SECRET is missing", async () => {
    const { POST } = await import("@/app/api/billing/razorpay/webhook/route");
    const res = await POST(
      new Request("http://localhost:3000/api/billing/razorpay/webhook", {
        method: "POST",
        body: "{}",
      }),
    );
    expect(res.status).toBe(503);
    expect((await res.json()).error.code).toBe("NOT_CONFIGURED");
  });

  it("rejects invalid webhook signatures with 401", async () => {
    process.env.RAZORPAY_WEBHOOK_SECRET = WEBHOOK_SECRET;
    const { POST } = await import("@/app/api/billing/razorpay/webhook/route");
    const raw = JSON.stringify({ event: "subscription.activated" });
    const res = await POST(
      new Request("http://localhost:3000/api/billing/razorpay/webhook", {
        method: "POST",
        headers: { "x-razorpay-signature": "invalid" },
        body: raw,
      }),
    );
    expect(res.status).toBe(401);
    expect((await res.json()).error.code).toBe("INVALID_SIGNATURE");
  });
});

describe("lib/mailer Resend adapter", () => {
  it("prefers Resend over Gmail when RESEND_* env vars are set on https", async () => {
    const prevBase = process.env.NEXT_PUBLIC_BASE_URL;
    process.env.NEXT_PUBLIC_BASE_URL = "https://cometurl.in";
    process.env.GMAIL_USER = "team@gmail.com";
    process.env.GMAIL_APP_PASSWORD = "abcd efgh ijkl mnop";
    process.env.RESEND_API_KEY = "re_test_123";
    process.env.RESEND_FROM_EMAIL = "alerts@cometurl.in";

    const { emailConfig, openMailer } = await import("@/lib/mailer");
    const cfg = emailConfig();
    expect(cfg).toEqual({ provider: "resend", apiKey: "re_test_123", from: "alerts@cometurl.in" });

    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ id: "em_1" }), { status: 200 }));
    const mailer = await openMailer(cfg, { fetchImpl });
    await mailer.send({
      to: "owner@example.com",
      subject: "First click!",
      text: "Hello",
      html: "<p>Hello</p>",
      unsubscribeUrl: "https://cometurl.in/unsub",
    });
    mailer.close();

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl.mock.calls[0][0]).toBe("https://api.resend.com/emails");

    delete process.env.RESEND_API_KEY;
    delete process.env.RESEND_FROM_EMAIL;
    delete process.env.GMAIL_USER;
    delete process.env.GMAIL_APP_PASSWORD;
    process.env.NEXT_PUBLIC_BASE_URL = prevBase;
  });
});
