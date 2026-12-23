import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Guest links (lib/guestLinks.js): remembered per browser, with a click count,
// and moved to the account at sign-up or login. Real MongoDB and Redis from .env.local;
// test data uses random names and is deleted at the end.

const cookieJar = new Map();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name) => (cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined),
    set: (name, value) => cookieJar.set(name, value),
    delete: (name) => cookieJar.delete(name),
  }),
  headers: async () => new Headers(),
}));
vi.mock("next/server", async (importOriginal) => ({ ...(await importOriginal()), connection: async () => {} }));
// Google's own part is skipped: the callback gets this ready-made profile.
const google = { profile: null };
vi.mock("@/lib/googleAuth", async (importOriginal) => ({
  ...(await importOriginal()),
  googleConfig: () => ({}),
  readGoogleCookie: () => ({ state: "s", verifier: "v", nonce: "n" }),
  finishGoogleLogin: async () => google.profile,
}));
// No real safety lookups in this file.
vi.mock("@/lib/safeBrowsing", async (importOriginal) => ({ ...(await importOriginal()), checkUrlSafety: async () => "safe" }));

const { connectDB } = await import("@/lib/db");
const { AUTH_COOKIE } = await import("@/lib/auth");
const { GUEST_COOKIE } = await import("@/lib/guestLinks");
const { cacheRedirectLink, getCachedLink } = await import("@/lib/linkCache");
const { getRedis } = await import("@/lib/redis");
const { hashIp } = await import("@/lib/rateLimit");
const { AuditLogModel } = await import("@/models/AuditLog");
const { ClickModel } = await import("@/models/Click");
const { DailyStatModel } = await import("@/models/DailyStat");
const { LinkModel } = await import("@/models/Link");
const { UserModel } = await import("@/models/User");
const { GET: listMine, POST: createLink } = await import("@/app/api/links/route");
const { GET: listGuest } = await import("@/app/api/links/guest/route");
const { GET: googleCallback } = await import("@/app/api/auth/google/callback/route");
const { NextRequest } = await import("next/server");
const { POST: login } = await import("@/app/api/auth/login/route");
const { POST: signup } = await import("@/app/api/auth/signup/route");

const tag = randomUUID().slice(0, 8);
const ip = `guest-test-${tag}`; // its own login counter, removed at the end
const codes = [];

const post = (path, body, headers = {}) =>
  new Request(`http://localhost:3000${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });

async function shorten(n, extra = {}) {
  const res = await createLink(post("/api/links", { longUrl: `https://example.com/${tag}/${n}`, ...extra }));
  const body = await res.json();
  if (body.link) codes.push(body.link.code);
  return { res, link: body.link };
}

const guestList = async () => (await (await listGuest()).json()).links;

const signUp = (name) =>
  signup(post("/api/auth/signup", { email: `guest-${name}-${tag}@comets-test.dev`, password: "long-enough-1" }, { "x-real-ip": ip }));

beforeAll(async () => {
  await connectDB();
});

beforeEach(() => cookieJar.clear());

afterAll(async () => {
  const conn = await connectDB();
  const users = await UserModel.find({ email: new RegExp(`-${tag}@comets-test\\.dev$`) }).select("_id");
  const links = await LinkModel.find({ code: { $in: codes } }).select("_id");
  const linkId = { $in: links.map((l) => l._id) };
  await Promise.all([
    DailyStatModel.deleteMany({ linkId }),
    ClickModel.deleteMany({ linkId }),
    AuditLogModel.deleteMany({ userId: { $in: users.map((u) => u._id) } }),
  ]);
  await LinkModel.deleteMany({ code: { $in: codes } });
  await UserModel.deleteMany({ _id: { $in: users.map((u) => u._id) } });
  await getRedis().del(`rl:auth:${hashIp(ip)}`, `rl:login-email:${hashIp(`guest-back-${tag}@comets-test.dev`)}`, ...codes.map((code) => `link:${code}`));
  await conn.disconnect();
});

describe("recent links of a guest", () => {
  it("lists the last 5 links of this browser, newest first, with clicks", async () => {
    for (let n = 1; n <= 6; n++) await shorten(`list-${n}`);
    await LinkModel.updateOne({ code: codes.at(-1) }, { totalClicks: 7 });

    const links = await guestList();
    expect(links.map((l) => l.longUrl.split("/").pop())).toEqual(["list-6", "list-5", "list-4", "list-3", "list-2"]);
    expect(links[0].totalClicks).toBe(7);
    // The count only: no id, no owner, no secret.
    expect(Object.keys(links[0]).sort()).toEqual(["code", "createdAt", "longUrl", "shortUrl", "totalClicks"]);
  });

  it("stores only a hash of the browser's secret and never sends it", async () => {
    const { link } = await shorten("hash");
    const secret = cookieJar.get(GUEST_COOKIE);
    const saved = await LinkModel.findOne({ code: link.code }).select("+guestKey");
    expect(secret).toMatch(/^[\w-]{43}$/);
    expect(saved.guestKey).toMatch(/^[0-9a-f]{64}$/);
    expect(saved.guestKey).not.toBe(secret);
    expect(JSON.stringify(link)).not.toContain(saved.guestKey);
  });

  it("another browser sees nothing, even if it knows the code or the hash", async () => {
    const { link } = await shorten("private");
    const saved = await LinkModel.findOne({ code: link.code }).select("+guestKey");
    for (const cookie of [undefined, link.code, saved.guestKey, "x".repeat(43)]) {
      cookieJar.clear();
      if (cookie) cookieJar.set(GUEST_COOKIE, cookie);
      expect(await guestList()).toEqual([]);
    }
  });

  it("gives no cookie when no link was made", async () => {
    const { res } = await shorten("bad", { longUrl: "not a url" });
    expect(res.status).toBe(400);
    expect(cookieJar.has(GUEST_COOKIE)).toBe(false);
  });
});

describe("sign-up", () => {
  it("moves this browser's links and their click history to the new account", async () => {
    const { link } = await shorten("move");
    const { _id: linkId } = await LinkModel.findOne({ code: link.code });
    await LinkModel.updateOne({ _id: linkId }, { totalClicks: 3 });
    await DailyStatModel.create({ linkId, day: "2026-12-23", clicks: 3 });
    await ClickModel.create({ linkId, clickedAt: new Date(), visitorHash: "h", eventId: randomUUID() });
    await cacheRedirectLink(link.code, { id: String(linkId), url: link.longUrl, active: true });

    const res = await signUp("move");
    expect(res.status).toBe(201);
    const { user } = await res.json();

    const mine = await (await listMine(new Request("http://localhost:3000/api/links"))).json();
    expect(mine.links.map((l) => [l.code, l.totalClicks])).toEqual([[link.code, 3]]);
    expect(String((await DailyStatModel.findOne({ linkId })).userId)).toBe(user.id);
    expect(String((await ClickModel.findOne({ linkId })).userId)).toBe(user.id);
    // The old cached copy said "no owner".
    expect(await getCachedLink(link.code)).toBeNull();
    // The secret is used up.
    expect(cookieJar.has(GUEST_COOKIE)).toBe(false);
    expect((await LinkModel.findById(linkId).select("+guestKey")).guestKey).toBeUndefined();
  });

  it("logging in to an existing account moves the links too, a wrong password does not", async () => {
    const { user } = await (await signUp("back")).json();
    cookieJar.clear();
    const { link } = await shorten("back");
    const owner = async () => (await LinkModel.findOne({ code: link.code })).userId;
    const logIn = (password) => login(post("/api/auth/login", { email: user.email, password }, { "x-real-ip": ip }));

    expect((await logIn("wrong-password")).status).toBe(401);
    expect(await owner()).toBeNull();
    expect((await logIn("long-enough-1")).status).toBe(200);
    expect(String(await owner())).toBe(user.id);
    expect(cookieJar.has(GUEST_COOKIE)).toBe(false);
  });

  it("Google: a new account and a later login both get the links", async () => {
    google.profile = { googleId: `g-${tag}`, email: `guest-google-${tag}@comets-test.dev`, name: "Guest" };
    const callback = () => googleCallback(new NextRequest("http://localhost:3000/api/auth/google/callback?code=c&state=s"));

    const { link } = await shorten("google-new");
    expect((await callback()).headers.get("location")).toContain("signin=google_new");
    const user = await UserModel.findOne({ email: google.profile.email });
    expect(String((await LinkModel.findOne({ code: link.code })).userId)).toBe(String(user._id));

    cookieJar.clear();
    const { link: later } = await shorten("google-login");
    await callback();
    expect(String((await LinkModel.findOne({ code: later.code })).userId)).toBe(String(user._id));
  });

  it("does not touch links made in another browser", async () => {
    const { link } = await shorten("theirs");
    cookieJar.clear();
    const { link: own } = await shorten("own");
    await signUp("other");

    const mine = await (await listMine(new Request("http://localhost:3000/api/links"))).json();
    expect(mine.links.map((l) => l.code)).toEqual([own.code]);
    expect((await LinkModel.findOne({ code: link.code })).userId).toBeNull();
  });

  it("the same secret cannot take a link a second time", async () => {
    const { link } = await shorten("twice");
    const secret = cookieJar.get(GUEST_COOKIE);
    const first = (await (await signUp("first")).json()).user;

    cookieJar.clear();
    cookieJar.set(GUEST_COOKIE, secret);
    expect(await guestList()).toEqual([]);
    expect((await signUp("second")).status).toBe(201);
    expect(String((await LinkModel.findOne({ code: link.code })).userId)).toBe(first.id);
  });

  it("works for someone who never made a guest link, and still logs them in", async () => {
    expect((await signUp("plain")).status).toBe(201);
    expect(cookieJar.has(AUTH_COOKIE)).toBe(true);
  });
});
