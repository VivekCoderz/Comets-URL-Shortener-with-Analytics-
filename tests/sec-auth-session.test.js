import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

// Session security: "Log out of all devices", the activity entries for
// sign-up / logout, and the Google callback revoking API keys when it takes
// over an email account (account pre-hijacking). Real MongoDB and Redis from
// .env.local; test data uses random emails and is deleted at the end.

const cookieJar = new Map();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name) => (cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined),
    set: (name, value) => cookieJar.set(typeof name === "object" ? name.name : name, typeof name === "object" ? name.value : value),
    delete: (name) => cookieJar.delete(typeof name === "object" ? name.name : name),
  }),
  headers: async () => new Headers(),
}));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal()),
  connection: async () => {},
}));

// The Google callback without talking to Google: the config, state cookie
// and state check always pass, and finishGoogleLogin returns `googleProfile`.
let googleProfile = null;
vi.mock("@/lib/googleAuth", async (importOriginal) => ({
  ...(await importOriginal()),
  googleConfig: () => ({ clientId: "cid", clientSecret: "s", redirectUri: "http://localhost:3000/api/auth/google/callback" }),
  readGoogleCookie: () => ({ state: "st", verifier: "ve", nonce: "no" }),
  sameSecret: () => true,
  finishGoogleLogin: async () => googleProfile,
}));

const { NextRequest } = await import("next/server");
const { AUTH_COOKIE, createToken, getCurrentUser, hashPassword } = await import("@/lib/auth");
const { generateApiKey, hashApiKey, KEY_PREFIX_LENGTH, requireApiKey } = await import("@/lib/apiKey");
const { connectDB } = await import("@/lib/db");
const { getRedis } = await import("@/lib/redis");
const { UserModel } = await import("@/models/User");
const { ApiKeyModel } = await import("@/models/ApiKey");
const { AuditLogModel } = await import("@/models/AuditLog");
const { POST: SIGNUP } = await import("@/app/api/auth/signup/route");
const { POST: LOGOUT } = await import("@/app/api/auth/logout/route");
const { POST: LOGOUT_ALL } = await import("@/app/api/auth/logout-all/route");
const { GET: GOOGLE_CALLBACK } = await import("@/app/api/auth/google/callback/route");

const tag = randomUUID().slice(0, 8);
const prefix = `test-${tag}:`; // own Redis counters for requireApiKey
const emails = [];
function newEmail(kind) {
  const email = `sec-${kind}-${tag}-${randomUUID().slice(0, 6)}@comets-test.dev`;
  emails.push(email);
  return email;
}

// Each request from its own made-up IP (TEST-NET-3), so the sign-up limit never blocks us.
let ipCounter = 0;
const post = (path, body) =>
  new Request(`http://localhost:3000${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": `203.0.113.${(++ipCounter % 250) + 1}`, "user-agent": "vitest" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

async function makeUser(kind, fields = {}) {
  await connectDB();
  return UserModel.create({ email: newEmail(kind), ...fields });
}

async function makeKey(userId) {
  const key = generateApiKey();
  await ApiKeyModel.create({
    userId,
    name: "attacker key",
    keyPrefix: key.slice(0, KEY_PREFIX_LENGTH),
    keyHash: hashApiKey(key),
    scopes: ["links:read"],
  });
  return key;
}

const bearer = (key) => new Request("http://localhost:3000/api/v1/links", { headers: { authorization: `Bearer ${key}` } });

beforeEach(() => cookieJar.clear());

afterAll(async () => {
  const keys = await getRedis().keys(`${prefix}*`);
  if (keys.length) await getRedis().del(...keys);
  await connectDB();
  const users = await UserModel.find({ email: { $in: emails } }, { _id: 1 });
  const ids = users.map((u) => u._id);
  await AuditLogModel.deleteMany({ userId: { $in: ids } });
  await ApiKeyModel.deleteMany({ userId: { $in: ids } });
  await UserModel.deleteMany({ _id: { $in: ids } });
});

describe("POST /api/auth/logout-all", () => {
  it("needs a login", async () => {
    const res = await LOGOUT_ALL(post("/api/auth/logout-all"));
    expect(res.status).toBe(401);
    expect((await res.json()).error.code).toBe("UNAUTHORIZED");
  });

  it("makes an old (copied) token stop working, clears the cookie and logs it", async () => {
    const user = await makeUser("all");
    const oldToken = await createToken(user._id, user.sessionVersion);
    cookieJar.set(AUTH_COOKIE, oldToken);
    expect((await getCurrentUser())?.email).toBe(user.email);

    const res = await LOGOUT_ALL(post("/api/auth/logout-all"));
    expect(res.status).toBe(200);
    expect(cookieJar.has(AUTH_COOKIE)).toBe(false);

    // Someone who copied the token earlier tries it again: refused.
    cookieJar.set(AUTH_COOKIE, oldToken);
    expect(await getCurrentUser()).toBeNull();
    expect((await UserModel.findById(user._id)).sessionVersion).toBe(user.sessionVersion + 1);

    const entry = await AuditLogModel.findOne({ userId: user._id, action: "logout_all" });
    expect(entry).not.toBeNull();
    expect(entry.userAgent).toBe("vitest");
  });
});

describe("POST /api/auth/logout", () => {
  it("logs 'logout' for a logged-in user and clears the cookie", async () => {
    const user = await makeUser("out");
    cookieJar.set(AUTH_COOKIE, await createToken(user._id, user.sessionVersion));
    const res = await LOGOUT(post("/api/auth/logout"));
    expect(res.status).toBe(200);
    expect(cookieJar.has(AUTH_COOKIE)).toBe(false);
    expect(await AuditLogModel.countDocuments({ userId: user._id, action: "logout" })).toBe(1);
  });

  it("still works without a login (nothing to log)", async () => {
    const res = await LOGOUT(post("/api/auth/logout"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });
});

describe("POST /api/auth/signup", () => {
  it("writes a 'signup' activity entry", async () => {
    const email = newEmail("signup");
    const res = await SIGNUP(post("/api/auth/signup", { email, password: "correct-horse-42" }));
    expect(res.status).toBe(201);
    const { user } = await res.json();
    expect(await AuditLogModel.countDocuments({ userId: user.id, action: "signup" })).toBe(1);
  });
});

describe("Google callback linking an existing email account", () => {
  const callback = () =>
    GOOGLE_CALLBACK(
      new NextRequest("http://localhost:3000/api/auth/google/callback?code=c&state=st", {
        headers: { cookie: "g_oauth=x", "user-agent": "vitest" },
      }),
    );

  it("revokes the pre-registered account's API keys and logs it", async () => {
    // The attacker signed up with the victim's email and made two keys.
    const user = await makeUser("hijack", { passwordHash: await hashPassword("attacker-pass-1") });
    const keyA = await makeKey(user._id);
    const keyB = await makeKey(user._id);
    expect((await requireApiKey(bearer(keyA), "links:read", { prefix })).error).toBeUndefined();

    // The real owner now signs in with Google (email verified by Google).
    googleProfile = { googleId: `g-${randomUUID()}`, email: user.email, name: "Owner" };
    const res = await callback();
    expect(res.status).toBe(302);
    expect(new URL(res.headers.get("location")).pathname).toBe("/dashboard");

    // Both keys are dead now.
    expect((await requireApiKey(bearer(keyA), "links:read", { prefix })).error.status).toBe(401);
    expect((await requireApiKey(bearer(keyB), "links:read", { prefix })).error.status).toBe(401);
    expect(await ApiKeyModel.countDocuments({ userId: user._id, revokedAt: null })).toBe(0);

    const linked = await UserModel.findById(user._id).select("+passwordHash");
    expect(linked.googleId).toBe(googleProfile.googleId);
    expect(linked.passwordHash).toBeUndefined();

    const entry = await AuditLogModel.findOne({ userId: user._id, action: "api_key.revoked" });
    expect(entry.details).toEqual({ reason: "google_linked", count: 2 });
  });

  it("does not touch keys on a normal Google login (already linked)", async () => {
    const googleId = `g-${randomUUID()}`;
    const user = await makeUser("linked", { googleId });
    const key = await makeKey(user._id);

    googleProfile = { googleId, email: user.email, name: null };
    const res = await callback();
    expect(new URL(res.headers.get("location")).pathname).toBe("/dashboard");
    expect((await requireApiKey(bearer(key), "links:read", { prefix })).error).toBeUndefined();
    expect(await AuditLogModel.countDocuments({ userId: user._id, action: "api_key.revoked" })).toBe(0);
  });
});
