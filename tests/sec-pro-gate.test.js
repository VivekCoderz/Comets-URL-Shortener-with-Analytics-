import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// The free Pro launch offer is only for Google-linked accounts
// (app/api/billing/plan/route.js, GOOGLE_REQUIRED).

const cookieJar = new Map();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name) =>
      cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined,
    set: (name, value) => cookieJar.set(name, value),
    delete: (name) => cookieJar.delete(name),
  }),
  headers: async () => new Headers(),
}));

const { connectDB } = await import("@/lib/db");
const { createToken, publicUser, AUTH_COOKIE } = await import("@/lib/auth");
const { PLANS } = await import("@/lib/plans");
const { UserModel } = await import("@/models/User");
const { ApiKeyModel } = await import("@/models/ApiKey");
const { POST: SET_PLAN } = await import("@/app/api/billing/plan/route");

const tag = randomUUID().slice(0, 8);
let passwordUser, googleUser, oldProUser;

// Calls the route as `user` (sets the login cookie first).
async function setPlan(user, plan) {
  cookieJar.clear();
  cookieJar.set(AUTH_COOKIE, await createToken(user._id));
  return SET_PLAN(
    new Request("http://localhost:3000/api/billing/plan", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ plan }),
    }),
  );
}

beforeAll(async () => {
  await connectDB();
  passwordUser = await UserModel.create({
    email: `progate-pw-${tag}@comets-test.dev`,
    passwordHash: "unused",
  });
  googleUser = await UserModel.create({
    email: `progate-g-${tag}@comets-test.dev`,
    googleId: `g-progate-${tag}`,
  });
  // Took Pro before this rule existed, with a password account.
  oldProUser = await UserModel.create({
    email: `progate-old-${tag}@comets-test.dev`,
    passwordHash: "unused",
    plan: "pro",
    dailyLinkLimit: PLANS.pro.dailyLinks,
  });
  await ApiKeyModel.create({
    userId: googleUser._id,
    name: "k",
    keyPrefix: "sk_pg" + tag.slice(0, 3),
    keyHash: `h-progate-${tag}`,
    scopes: ["links:read"],
  });
});

afterAll(async () => {
  const ids = [passwordUser, googleUser, oldProUser].filter(Boolean).map((u) => u._id);
  await ApiKeyModel.deleteMany({ userId: { $in: ids } });
  await UserModel.deleteMany({ _id: { $in: ids } });
});

describe("Pro launch offer needs Google", () => {
  it("a password user without Google gets 403 GOOGLE_REQUIRED and stays Free", async () => {
    const res = await setPlan(passwordUser, "pro");
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error.code).toBe("GOOGLE_REQUIRED");
    expect(body.error.message).toMatch(/Google/);
    const fresh = await UserModel.findById(passwordUser._id).lean();
    expect(fresh.plan).toBe("free");
    expect(fresh.dailyLinkLimit).toBe(PLANS.free.dailyLinks);
  });

  it("a Google-linked user gets Pro and the limits rise", async () => {
    const res = await setPlan(googleUser, "pro");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.user.plan).toBe("pro");
    expect(body.user.googleLinked).toBe(true);
    const fresh = await UserModel.findById(googleUser._id).lean();
    expect(fresh.plan).toBe("pro");
    expect(fresh.dailyLinkLimit).toBe(PLANS.pro.dailyLinks);
    const key = await ApiKeyModel.findOne({ userId: googleUser._id }).lean();
    expect(key.rateLimitPerMin).toBe(PLANS.pro.apiPerMinute);
  });

  it("an existing Pro user without Google keeps Pro and can switch to Free", async () => {
    const keep = await setPlan(oldProUser, "pro");
    expect(keep.status).toBe(200);
    expect((await UserModel.findById(oldProUser._id).lean()).plan).toBe("pro");

    const down = await setPlan(oldProUser, "free");
    expect(down.status).toBe(200);
    const fresh = await UserModel.findById(oldProUser._id).lean();
    expect(fresh.plan).toBe("free");
    expect(fresh.dailyLinkLimit).toBe(PLANS.free.dailyLinks);

    // Once back on Free, the launch offer needs Google like everyone else.
    const again = await setPlan(oldProUser, "pro");
    expect(again.status).toBe(403);
  });

  it("switching to Free always works, even without Google", async () => {
    const res = await setPlan(passwordUser, "free");
    expect(res.status).toBe(200);
  });

  it("Business has the same Google rule as Pro", async () => {
    const res = await setPlan(passwordUser, "business");
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error.code).toBe("GOOGLE_REQUIRED");
    expect(body.error.message).toMatch(/Business/);
    expect((await UserModel.findById(passwordUser._id).lean()).plan).toBe("free");
  });
});

describe("publicUser", () => {
  it("exposes googleLinked", async () => {
    const pw = await UserModel.findById(passwordUser._id);
    const g = await UserModel.findById(googleUser._id);
    expect(publicUser(pw).googleLinked).toBe(false);
    expect(publicUser(g).googleLinked).toBe(true);
    expect(publicUser(pw)).not.toHaveProperty("passwordHash");
    expect(publicUser(g)).not.toHaveProperty("googleId");
  });
});
