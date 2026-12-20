import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// Security fixes (sec/safety-keys-health):
//   1. the Safe Browsing re-check also checks smart-routing destinations
//   2. GET /api/health never shows raw MongoDB/Redis error text
//   3. parallel POST /api/keys can't go over the active-key cap
//   4. lastUsedAt is written at most once a minute per API key
// Real MongoDB and Redis, like the other tests. Google is a fake `check` function.

const cookieJar = new Map();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name) => (cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined),
    set: (name, value) => cookieJar.set(name, value),
    delete: (name) => cookieJar.delete(name),
  }),
  headers: async () => new Headers(),
}));

// connection() only works inside a real Next.js request; here it does nothing.
vi.mock("next/server", async (importOriginal) => ({ ...(await importOriginal()), connection: async () => {} }));

// The real Redis client, except that the health test can make ping() fail
// with an error that names an env var and a host (what must not leak).
const fake = vi.hoisted(() => ({ redisDown: false }));
vi.mock("@/lib/redis", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    getRedis: () =>
      fake.redisDown
        ? {
            ping: async () => {
              throw new Error("UPSTASH_REDIS_REST_URL https://secret-host.internal:6379 unreachable");
            },
          }
        : actual.getRedis(),
  };
});

const { connectDB } = await import("@/lib/db");
const { getRedis } = await import("@/lib/redis");
const { createToken, AUTH_COOKIE } = await import("@/lib/auth");
const { generateApiKey, hashApiKey, KEY_PREFIX_LENGTH, LAST_USED_EVERY_MS, MAX_ACTIVE_KEYS, requireApiKey } =
  await import("@/lib/apiKey");
const { planFor } = await import("@/lib/plans");
const { LinkModel } = await import("@/models/Link");
const { UserModel } = await import("@/models/User");
const { ApiKeyModel } = await import("@/models/ApiKey");
const { recheckLinks } = await import("@/lib/safetyRecheck");
const { GET: health } = await import("@/app/api/health/route");
const { POST: createKeyRoute } = await import("@/app/api/keys/route");

const tag = randomUUID().slice(0, 8);
const prefix = `test-${tag}:`; // own rate-limit counters for requireApiKey
const GOOD = `https://good-${tag}.example/`;
const BAD = `https://bad-${tag}.example/`;
let owner;

beforeAll(async () => {
  await connectDB();
  owner = await UserModel.create({ email: `sec-skh-${tag}@comets-test.dev`, passwordHash: "x" });
});

afterAll(async () => {
  await LinkModel.deleteMany({ code: { $regex: `-${tag}$` } });
  await ApiKeyModel.deleteMany({ userId: owner._id });
  await UserModel.deleteMany({ _id: owner._id });

  const redis = getRedis();
  const keys = [`lock:apikeys:${owner._id}`];
  let cursor = 0;
  do {
    const [next, found] = await redis.scan(cursor, { match: `${prefix}*`, count: 1000 });
    cursor = Number(next);
    keys.push(...found);
  } while (cursor !== 0);
  await redis.del(...keys);
});

describe("recheckLinks: smart-routing destinations", () => {
  it("disables a link when only a rule, variant or fallback URL is unsafe", async () => {
    const routed = (routing) => ({ longUrl: GOOD, createdVia: "guest", routing });
    const [ruleBad, variantBad, fallbackBad, allGood] = await LinkModel.create([
      { code: `skh1-${tag}`, ...routed({ rules: [{ type: "device", values: ["mobile"], url: BAD }] }) },
      { code: `skh2-${tag}`, ...routed({ variants: [{ url: GOOD, weight: 50 }, { url: BAD, weight: 50 }] }) },
      { code: `skh3-${tag}`, ...routed({ fallbackUrl: BAD }) },
      { code: `skh4-${tag}`, ...routed({ variants: [{ url: GOOD, weight: 50 }, { url: `${GOOD}b`, weight: 50 }] }) },
    ]);
    await getRedis().set(`link:${ruleBad.code}`, { id: "x", url: GOOD, active: true });

    // Other tests' links may be in the shared database: "unchecked" leaves them as they are.
    const ours = new Set([GOOD, `${GOOD}b`, BAD]);
    const check = async (url) => (!ours.has(url) ? "unchecked" : url === BAD ? "unsafe" : "safe");
    await recheckLinks({ limit: 1000, check });

    const load = (link) => LinkModel.findById(link._id).lean();
    for (const link of [ruleBad, variantBad, fallbackBad]) {
      const saved = await load(link);
      expect(saved.safetyStatus).toBe("unsafe");
      expect(saved.isActive).toBe(false);
    }
    expect(await getRedis().get(`link:${ruleBad.code}`)).toBeNull();

    const fine = await load(allGood);
    expect(fine.safetyStatus).toBe("safe");
    expect(fine.isActive).toBe(true);
  });

  it("keeps a link unchecked when Google can't answer for one destination", async () => {
    const link = await LinkModel.create({
      code: `skh5-${tag}`,
      longUrl: GOOD,
      createdVia: "guest",
      routing: { fallbackUrl: `${GOOD}later` },
    });
    const check = async (url) => (url === GOOD ? "safe" : "unchecked");
    await recheckLinks({ limit: 1000, check });
    expect((await LinkModel.findById(link._id).lean()).safetyStatus).toBe("unchecked");
  });
});

describe("GET /api/health", () => {
  it("answers ok/ms only, never the raw error text", async () => {
    fake.redisDown = true;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const res = await health();
      expect(res.status).toBe(503);
      const body = await res.json();
      expect(body.status).toBe("error");
      expect(Object.keys(body.redis).sort()).toEqual(["ms", "ok"]);
      expect(body.redis.ok).toBe(false);
      expect(Object.keys(body.mongodb).sort()).toEqual(["ms", "ok"]);

      const text = JSON.stringify(body);
      expect(text).not.toContain("UPSTASH");
      expect(text).not.toContain("secret-host");
      expect(text).not.toContain("error\":\""); // no "error" field with a message
      // The details are still in the server log.
      expect(warn.mock.calls.flat().join(" ")).toContain("secret-host");
    } finally {
      fake.redisDown = false;
      warn.mockRestore();
    }
  });

  it("still says ok when both services answer", async () => {
    const res = await health();
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ status: "ok", mongodb: { ok: true }, redis: { ok: true } });
  });

  // A live site without a working key saves every link as "unchecked" (unsafe
  // links get through), so /api/health shows it. Only true/false, never the key.
  it("says whether the Web Risk check works, without showing the key", async () => {
    const savedKey = process.env.GOOGLE_WEB_RISK_API_KEY;
    const savedLast = await getRedis().get("webrisk:last");
    const body = async () => (await health()).json();
    try {
      process.env.GOOGLE_WEB_RISK_API_KEY = "health-test-key-123";

      // Key set, nothing asked yet → ok.
      await getRedis().del("webrisk:last");
      const fresh = await body();
      expect(fresh.safeBrowsing).toEqual({ ok: true });
      expect(JSON.stringify(fresh)).not.toContain("health-test-key-123");

      // Key set but the last call to Google failed (wrong key, billing off…) → not ok.
      await getRedis().set("webrisk:last", "failed");
      expect((await body()).safeBrowsing).toEqual({ ok: false });

      await getRedis().set("webrisk:last", "ok");
      expect((await body()).safeBrowsing).toEqual({ ok: true });

      delete process.env.GOOGLE_WEB_RISK_API_KEY;
      const withoutKey = await health();
      // A missing key is reported, but the app itself still works: status stays ok.
      expect(withoutKey.status).toBe(200);
      expect(await withoutKey.json()).toMatchObject({ status: "ok", safeBrowsing: { ok: false } });
    } finally {
      if (savedKey === undefined) delete process.env.GOOGLE_WEB_RISK_API_KEY;
      else process.env.GOOGLE_WEB_RISK_API_KEY = savedKey;
      if (savedLast === null) await getRedis().del("webrisk:last");
      else await getRedis().set("webrisk:last", savedLast);
    }
  });
});

describe("POST /api/keys: active-key cap under parallel requests", () => {
  it("never creates more keys than the cap", async () => {
    cookieJar.set(AUTH_COOKIE, await createToken(owner._id));
    const maxKeys = Math.max(MAX_ACTIVE_KEYS, planFor(owner).apiKeys);

    // One slot left, then 10 requests at the same moment.
    for (let i = 0; i < maxKeys - 1; i += 1) {
      const key = generateApiKey();
      await ApiKeyModel.create({
        userId: owner._id,
        name: `pre ${i}`,
        scopes: ["links:read"],
        keyPrefix: key.slice(0, KEY_PREFIX_LENGTH),
        keyHash: hashApiKey(key),
      });
    }
    const post = () =>
      createKeyRoute(
        new Request("http://localhost:3000/api/keys", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name: "parallel", scopes: ["links:read"] }),
        }),
      );
    const answers = await Promise.all(Array.from({ length: 10 }, post));

    const statuses = answers.map((res) => res.status);
    expect(statuses.every((status) => status === 201 || status === 409)).toBe(true);
    expect(statuses.filter((status) => status === 201).length).toBeLessThanOrEqual(1);
    expect(await ApiKeyModel.countDocuments({ userId: owner._id, revokedAt: null })).toBeLessThanOrEqual(maxKeys);

    // The lock is released afterwards: the next request gets the normal answer.
    const after = await post();
    expect(after.status).toBe(409);
    expect((await after.json()).error.code).toBe("KEY_LIMIT_REACHED");
  });
});

describe("requireApiKey: lastUsedAt", () => {
  async function makeKey(lastUsedAt) {
    const key = generateApiKey();
    const doc = await ApiKeyModel.create({
      userId: owner._id,
      name: "last used",
      scopes: ["links:read"],
      keyPrefix: key.slice(0, KEY_PREFIX_LENGTH),
      keyHash: hashApiKey(key),
      lastUsedAt,
    });
    return { key, doc };
  }
  const call = (key, now) =>
    requireApiKey(new Request("http://localhost:3000/api/v1/links", { headers: { authorization: `Bearer ${key}` } }), "links:read", {
      prefix,
      now,
    });

  it("is not rewritten within 60 seconds", async () => {
    const now = new Date();
    const recent = new Date(now.getTime() - 30_000);
    const { key, doc } = await makeKey(recent);
    const result = await call(key, now);
    expect(result.error).toBeUndefined();
    expect((await ApiKeyModel.findById(doc._id).lean()).lastUsedAt.getTime()).toBe(recent.getTime());
  });

  it("is written when missing or older than 60 seconds", async () => {
    const now = new Date();
    const { key: fresh, doc: freshDoc } = await makeKey(undefined);
    await call(fresh, now);
    expect((await ApiKeyModel.findById(freshDoc._id).lean()).lastUsedAt.getTime()).toBe(now.getTime());

    const { key: old, doc: oldDoc } = await makeKey(new Date(now.getTime() - LAST_USED_EVERY_MS - 1000));
    await call(old, now);
    expect((await ApiKeyModel.findById(oldDoc._id).lean()).lastUsedAt.getTime()).toBe(now.getTime());
  });
});
