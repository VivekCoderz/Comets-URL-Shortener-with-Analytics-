import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";

// "Continue with Google" helpers, the per-email login lock and the session
// version in login cookies (sign out everywhere). Real MongoDB and Redis from
// .env.local; test data uses random names and is deleted at the end.

const cookieJar = new Map();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name) => (cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined),
    set: (name, value) => cookieJar.set(typeof name === "object" ? name.name : name, typeof name === "object" ? name.value : value),
    delete: (name) => cookieJar.delete(name),
  }),
  headers: async () => new Headers(),
}));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal()),
  connection: async () => {},
}));

const { googleConfig, readGoogleCookie, sameSecret, startGoogleLogin } = await import("@/lib/googleAuth");
const { checkEmailLoginLock, recordEmailLoginFailure, EMAIL_FAIL_LIMIT, EMAIL_FAIL_WINDOW_SECONDS } = await import("@/lib/rateLimit");
const { AUTH_COOKIE, createToken, getCurrentUser } = await import("@/lib/auth");
const { connectDB } = await import("@/lib/db");
const { getRedis } = await import("@/lib/redis");
const { UserModel } = await import("@/models/User");

const prefix = `test-${randomUUID().slice(0, 8)}:`;
const email = `google-${randomUUID()}@comets-test.dev`;

afterAll(async () => {
  const keys = await getRedis().keys(`${prefix}*`);
  if (keys.length) await getRedis().del(...keys);
  await connectDB();
  await UserModel.deleteMany({ email });
  vi.unstubAllEnvs();
});

describe("googleConfig", () => {
  it("is null until both the client id and secret are set", () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
    expect(googleConfig()).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "id.apps.googleusercontent.com");
    expect(googleConfig()).toBeNull();
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "secret");
    expect(googleConfig().redirectUri).toMatch(/\/api\/auth\/google\/callback$/);
  });
});

describe("startGoogleLogin", () => {
  const config = { clientId: "cid", clientSecret: "s", redirectUri: "https://comets.test/api/auth/google/callback" };

  it("sends PKCE (S256), state and nonce to Google, and remembers them", () => {
    const { url, cookie } = startGoogleLogin(config);
    const params = new URL(url).searchParams;
    const saved = readGoogleCookie(cookie);
    expect(params.get("code_challenge_method")).toBe("S256");
    expect(params.get("state")).toBe(saved.state);
    expect(params.get("nonce")).toBe(saved.nonce);
    // The verifier itself never goes in the URL, only its hash.
    expect(url).not.toContain(saved.verifier);
    expect(params.get("redirect_uri")).toBe(config.redirectUri);
  });

  it("makes a new random state every time", () => {
    const a = readGoogleCookie(startGoogleLogin(config).cookie);
    const b = readGoogleCookie(startGoogleLogin(config).cookie);
    expect(a.state).not.toBe(b.state);
  });
});

describe("sameSecret / readGoogleCookie", () => {
  it("matches only equal, non-empty strings", () => {
    expect(sameSecret("abc", "abc")).toBe(true);
    expect(sameSecret("abc", "abd")).toBe(false);
    expect(sameSecret("abc", "abcd")).toBe(false);
    expect(sameSecret("", "")).toBe(false);
    expect(sameSecret(null, undefined)).toBe(false);
  });

  it("refuses a missing, broken or incomplete cookie", () => {
    expect(readGoogleCookie(undefined)).toBeNull();
    expect(readGoogleCookie("not json")).toBeNull();
    expect(readGoogleCookie(JSON.stringify({ state: "x" }))).toBeNull();
  });
});

describe("per-email login lock", () => {
  it(`locks an email after ${EMAIL_FAIL_LIMIT} failed logins, from any IP`, async () => {
    const target = `lock-${randomUUID()}@comets-test.dev`;
    for (let i = 0; i < EMAIL_FAIL_LIMIT; i++) {
      expect((await checkEmailLoginLock(target, { prefix })).ok).toBe(true);
      await recordEmailLoginFailure(target, { prefix });
    }
    const locked = await checkEmailLoginLock(target, { prefix });
    expect(locked.ok).toBe(false);
    expect(locked.retryAfter).toBeLessThanOrEqual(EMAIL_FAIL_WINDOW_SECONDS);
    // Another email is not affected, and the raw email is never in the key.
    expect((await checkEmailLoginLock(`other-${target}`, { prefix })).ok).toBe(true);
    const keys = await getRedis().keys(`${prefix}*`);
    expect(keys.some((key) => key.includes(target))).toBe(false);
  });
});

describe("session version (sign out everywhere)", () => {
  it("an old login cookie stops working once sessionVersion goes up", async () => {
    await connectDB();
    const user = await UserModel.create({ email, googleId: `g-${randomUUID()}` });
    cookieJar.set(AUTH_COOKIE, await createToken(user._id, user.sessionVersion));
    expect((await getCurrentUser())?.email).toBe(email);

    // What the Google callback does when it takes over an email account.
    await UserModel.updateOne({ _id: user._id }, { $inc: { sessionVersion: 1 } });
    expect(await getCurrentUser()).toBeNull();

    // A new cookie with the new version works again.
    cookieJar.set(AUTH_COOKIE, await createToken(user._id, 1));
    expect((await getCurrentUser())?.email).toBe(email);
  });
});
