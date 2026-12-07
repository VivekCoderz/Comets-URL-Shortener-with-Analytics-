import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Security fixes for link creation abuse:
//   1. The daily allowance is taken BEFORE Safe Browsing and the password hash,
//      and given back when no link is created (e.g. unsafe URL).
//   2. A per-minute burst limit on POST /api/links (429 RATE_LIMITED).
//   3. A per-user limit on PUT /api/links/[id]/routing.
//   4. "link.created" audit entries record the device (IP hash, user agent).
// Real MongoDB and Redis; Safe Browsing is replaced by a spy so we can see
// whether it was asked. Every key, link, user and audit entry is cleaned up.

const cookieJar = new Map();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name) => (cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined),
    set: (name, value) => cookieJar.set(name, value),
    delete: (name) => cookieJar.delete(name),
  }),
  headers: async () => new Headers(),
}));

// The spy answers "safe" unless a test says otherwise.
const safety = vi.hoisted(() => ({ check: null }));
vi.mock("@/lib/safeBrowsing", async (importOriginal) => {
  const original = await importOriginal();
  safety.check = vi.fn(async () => "safe");
  return { ...original, checkUrlSafety: safety.check };
});

const { connectDB } = await import("@/lib/db");
const { getRedis } = await import("@/lib/redis");
const { createToken, AUTH_COOKIE } = await import("@/lib/auth");
const { hashIp } = await import("@/lib/rateLimit");
const { istDay } = await import("@/lib/time");
const { UserModel } = await import("@/models/User");
const { LinkModel } = await import("@/models/Link");
const { AuditLogModel } = await import("@/models/AuditLog");
const { POST } = await import("@/app/api/links/route");
const { PUT } = await import("@/app/api/links/[id]/routing/route");

const tag = randomUUID().slice(0, 8);
const redisKeys = new Set(); // every Redis key a test touched, deleted at the end
const users = [];

// A random IP from the 198.18.0.0/15 test range, so parallel runs don't share counters.
function randomIp() {
  return `198.18.${Math.floor(Math.random() * 256)}.${Math.floor(Math.random() * 254) + 1}`;
}

const guestDayKey = (ip) => `rl:guest:${hashIp(ip)}:${istDay()}`;
const guestBurstKey = (ip) => `rl:create-min:${hashIp(ip)}`;
const userDayKey = (user) => `rl:create:${user._id}:${istDay()}`;
const userBurstKey = (user) => `rl:create-min:user:${user._id}`;
const routingKey = (user) => `rl:routing:${user._id}`;

// Puts a counter at `value` (as if that many requests already happened).
async function setCounter(key, value) {
  redisKeys.add(key);
  await getRedis().set(key, value, { ex: 120 });
}

async function makeUser(name) {
  const user = await UserModel.create({
    email: `sec-abuse-${name}-${tag}@comets-test.dev`,
    name,
    passwordHash: "not-used-in-these-tests",
  });
  users.push(user);
  return user;
}

async function loginAs(user) {
  cookieJar.set(AUTH_COOKIE, await createToken(user._id));
}

async function shorten(body, { ip, userAgent } = {}) {
  const headers = { "content-type": "application/json" };
  if (ip) headers["x-forwarded-for"] = ip;
  if (userAgent) headers["user-agent"] = userAgent;
  const res = await POST(
    new Request("http://localhost:3000/api/links", { method: "POST", headers, body: JSON.stringify(body) }),
  );
  return { res, body: await res.json() };
}

beforeAll(async () => {
  await connectDB();
});

beforeEach(() => {
  cookieJar.clear();
  safety.check.mockReset();
  safety.check.mockImplementation(async () => "safe");
});

afterAll(async () => {
  const conn = await connectDB();
  const ids = users.map((u) => u._id);
  await LinkModel.deleteMany({ $or: [{ userId: { $in: ids } }, { longUrl: { $regex: `^https://example\\.com/${tag}/` } }] });
  await AuditLogModel.deleteMany({ userId: { $in: ids } });
  await UserModel.deleteMany({ _id: { $in: ids } });
  if (redisKeys.size) await getRedis().del(...redisKeys);
  await conn.disconnect();
});

describe("daily allowance is taken before Safe Browsing", () => {
  it("a guest over the daily limit gets 429 and Safe Browsing is never asked", async () => {
    const ip = randomIp();
    redisKeys.add(guestBurstKey(ip));
    await setCounter(guestDayKey(ip), 10); // all 10 guest links used today

    const { res, body } = await shorten({ longUrl: `https://example.com/${tag}/g-over` }, { ip });
    expect(res.status).toBe(429);
    expect(body.error.code).toBe("DAILY_LIMIT_REACHED");
    expect(safety.check).not.toHaveBeenCalled();
  });

  it("a user over the daily limit gets 429, no Safe Browsing and no password hash work", async () => {
    const user = await makeUser("over");
    await loginAs(user);
    redisKeys.add(userBurstKey(user));
    await setCounter(userDayKey(user), user.dailyLinkLimit);

    const { res, body } = await shorten({ longUrl: `https://example.com/${tag}/u-over`, password: "secret123" });
    expect(res.status).toBe(429);
    expect(body.error.code).toBe("DAILY_LIMIT_REACHED");
    expect(safety.check).not.toHaveBeenCalled();
  });

  it("an unsafe URL gives the daily slot back", async () => {
    const ip = randomIp();
    redisKeys.add(guestBurstKey(ip));
    redisKeys.add(guestDayKey(ip));
    safety.check.mockImplementation(async () => "unsafe");

    const { res, body } = await shorten({ longUrl: `https://example.com/${tag}/unsafe` }, { ip });
    expect(res.status).toBe(422);
    expect(body.error.code).toBe("UNSAFE_URL");
    expect(safety.check).toHaveBeenCalledTimes(1);
    // The counter went +1 then -1: nothing used up today.
    expect(Number((await getRedis().get(guestDayKey(ip))) ?? 0)).toBe(0);
  });

  it("a taken alias gives the daily slot back", async () => {
    const ip = randomIp();
    redisKeys.add(guestBurstKey(ip));
    redisKeys.add(guestDayKey(ip));
    const alias = `sa-taken-${tag}`.toLowerCase();
    await LinkModel.create({ code: alias, longUrl: `https://example.com/${tag}/first`, createdVia: "guest" });

    const { res, body } = await shorten({ longUrl: `https://example.com/${tag}/second`, alias }, { ip });
    expect(res.status).toBe(409);
    expect(body.error.code).toBe("ALIAS_TAKEN");
    expect(Number((await getRedis().get(guestDayKey(ip))) ?? 0)).toBe(0);
  });

  it("an unexpected database error gives the daily slot back", async () => {
    const ip = randomIp();
    redisKeys.add(guestBurstKey(ip));
    redisKeys.add(guestDayKey(ip));
    const spy = vi.spyOn(LinkModel, "create").mockRejectedValueOnce(new Error("database down"));

    try {
      await expect(shorten({ longUrl: `https://example.com/${tag}/db-error` }, { ip })).rejects.toThrow(
        "database down",
      );
    } finally {
      spy.mockRestore();
    }
    expect(Number((await getRedis().get(guestDayKey(ip))) ?? 0)).toBe(0);
  });

  it("a normal create still works and asks Safe Browsing once", async () => {
    const ip = randomIp();
    redisKeys.add(guestBurstKey(ip));
    redisKeys.add(guestDayKey(ip));

    const { res, body } = await shorten({ longUrl: `https://example.com/${tag}/ok` }, { ip });
    expect(res.status).toBe(201);
    expect(body.link.safetyStatus ?? "safe").toBe("safe");
    expect(safety.check).toHaveBeenCalledTimes(1);
    expect(Number(await getRedis().get(guestDayKey(ip)))).toBe(1);
  });
});

describe("per-minute burst limit on POST /api/links", () => {
  it("answers 429 RATE_LIMITED with Retry-After after 20 guest creates in a minute", async () => {
    const ip = randomIp();
    redisKeys.add(guestDayKey(ip));
    await setCounter(guestBurstKey(ip), 20);

    const { res, body } = await shorten({ longUrl: `https://example.com/${tag}/burst` }, { ip });
    expect(res.status).toBe(429);
    expect(body.error.code).toBe("RATE_LIMITED");
    expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(safety.check).not.toHaveBeenCalled();
    // The daily allowance was not touched.
    expect(await getRedis().get(guestDayKey(ip))).toBeNull();
  });

  it("limits logged-in users at 60 a minute", async () => {
    const user = await makeUser("burst");
    await loginAs(user);
    redisKeys.add(userDayKey(user));
    await setCounter(userBurstKey(user), 60);

    const { res, body } = await shorten({ longUrl: `https://example.com/${tag}/u-burst` });
    expect(res.status).toBe(429);
    expect(body.error.code).toBe("RATE_LIMITED");
    expect(safety.check).not.toHaveBeenCalled();
  });
});

describe("link.created audit entry", () => {
  it("records the device of a dashboard create", async () => {
    const user = await makeUser("audit");
    await loginAs(user);
    redisKeys.add(userDayKey(user));
    redisKeys.add(userBurstKey(user));

    const { res, body } = await shorten(
      { longUrl: `https://example.com/${tag}/audit` },
      { ip: randomIp(), userAgent: "sec-link-abuse-test" },
    );
    expect(res.status).toBe(201);
    const entry = await AuditLogModel.findOne({ userId: user._id, action: "link.created" });
    expect(entry.details.code).toBe(body.link.code);
    expect(entry.userAgent).toBe("sec-link-abuse-test");
    expect(entry.ipHash).toEqual(expect.any(String));
  });
});

describe("PUT /api/links/[id]/routing rate limit", () => {
  async function putRouting(id, routing = {}) {
    const res = await PUT(
      new Request(`http://localhost:3000/api/links/${id}/routing`, { method: "PUT", body: JSON.stringify(routing) }),
      { params: Promise.resolve({ id }) },
    );
    return { res, body: await res.json() };
  }

  it("lets a user save under the limit, then answers 429 after 10 a minute", async () => {
    const user = await makeUser("routing");
    await loginAs(user);
    redisKeys.add(routingKey(user));
    const link = await LinkModel.create({
      userId: user._id,
      code: `sa${tag}`.toLowerCase(),
      longUrl: `https://example.com/${tag}/routing`,
      createdVia: "dashboard",
    });

    expect((await putRouting(String(link._id))).res.status).toBe(200);

    await setCounter(routingKey(user), 10);
    const { res, body } = await putRouting(String(link._id), {
      variants: [
        { url: `https://example.com/${tag}/a`, weight: 50 },
        { url: `https://example.com/${tag}/b`, weight: 50 },
      ],
    });
    expect(res.status).toBe(429);
    expect(body.error.code).toBe("RATE_LIMITED");
    expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(safety.check).not.toHaveBeenCalled();
  });
});
