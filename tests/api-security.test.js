import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Security tests for API keys and the public API /api/v1 (board task CMT-68,
// PRD FR-12, section 8.4). Real MongoDB and Redis, route functions called
// directly, everything cleaned up at the end.

const cookieJar = new Map();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name) => (cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined),
    set: (name, value) => cookieJar.set(name, value),
    delete: (name) => cookieJar.delete(name),
  }),
  headers: async () => new Headers(),
}));

const { connectDB } = await import("@/lib/db");
const { getRedis } = await import("@/lib/redis");
const { createToken, AUTH_COOKIE } = await import("@/lib/auth");
const { UserModel } = await import("@/models/User");
const { LinkModel } = await import("@/models/Link");
const { ApiKeyModel } = await import("@/models/ApiKey");
const { hashApiKey } = await import("@/lib/apiKey");
const { POST: CREATE_KEY } = await import("@/app/api/keys/route");
const { DELETE: REVOKE_KEY } = await import("@/app/api/keys/[id]/route");
const V1_LINKS = await import("@/app/api/v1/links/route");
const V1_ONE = await import("@/app/api/v1/links/[code]/route");
const V1_ANALYTICS = await import("@/app/api/v1/links/[code]/analytics/route");

const tag = randomUUID().slice(0, 8);
let userA, userB, linkB;

async function loginAs(user) {
  cookieJar.clear();
  cookieJar.set(AUTH_COOKIE, await createToken(user._id));
}

async function newKey(user, scopes) {
  await loginAs(user);
  const res = await CREATE_KEY(
    new Request("http://localhost:3000/api/keys", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: `test ${tag}`, scopes }),
    }),
  );
  cookieJar.clear(); // the API must work with the key alone, no cookie
  return { res, body: await res.json() };
}

function v1(path, { key, method = "GET", body } = {}) {
  const headers = { "content-type": "application/json", "x-forwarded-for": "198.18.0.1" };
  if (key) headers.authorization = `Bearer ${key}`;
  return new Request(`http://localhost:3000${path}`, {
    method,
    headers,
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}
const codeCtx = (code) => ({ params: Promise.resolve({ code }) });

beforeAll(async () => {
  await connectDB();
  [userA, userB] = await UserModel.create([
    { email: `api-a-${tag}@comets-test.dev`, passwordHash: "unused" },
    { email: `api-b-${tag}@comets-test.dev`, passwordHash: "unused" },
  ]);
  linkB = await LinkModel.create({
    userId: userB._id,
    code: `apib-${tag}`,
    longUrl: "https://example.com/b",
    createdVia: "dashboard",
  });
});

beforeEach(() => cookieJar.clear());

afterAll(async () => {
  const ids = [userA?._id, userB?._id];
  const keys = await ApiKeyModel.find({ userId: { $in: ids } }, { _id: 1 }).lean();
  const redis = getRedis();
  for (const key of keys) {
    const counters = await redis.keys(`rl:api:${key._id}:*`);
    if (counters.length) await redis.del(...counters);
  }
  const daily = await redis.keys(`rl:create:${userA?._id}:*`);
  if (daily.length) await redis.del(...daily);
  await LinkModel.deleteMany({ userId: { $in: ids } });
  await ApiKeyModel.deleteMany({ userId: { $in: ids } });
  await UserModel.deleteMany({ _id: { $in: ids } });
});

describe("API key storage", () => {
  it("shows the full key once and stores only its SHA-256 hash and prefix", async () => {
    const { res, body } = await newKey(userA, ["links:read"]);
    expect(res.status).toBe(201);
    expect(body.key).toMatch(/^sk_[A-Za-z0-9_-]{32}$/);

    const stored = await ApiKeyModel.findById(body.apiKey.id).select("+keyHash").lean();
    expect(stored.keyHash).toBe(hashApiKey(body.key));
    expect(stored.keyPrefix).toBe(body.key.slice(0, 8));
    expect(JSON.stringify(stored)).not.toContain(body.key);
    expect(JSON.stringify(body.apiKey)).not.toContain(body.key);
  });
});

describe("/api/v1 refuses bad keys", () => {
  it("no Authorization header → 401", async () => {
    const res = await V1_LINKS.GET(v1("/api/v1/links"));
    expect(res.status).toBe(401);
  });

  it("random key → 401", async () => {
    const res = await V1_LINKS.GET(v1("/api/v1/links", { key: `sk_${"x".repeat(32)}` }));
    expect(res.status).toBe(401);
  });

  it("login cookie alone does not work on /api/v1 → 401", async () => {
    await loginAs(userA);
    const res = await V1_LINKS.GET(v1("/api/v1/links"));
    expect(res.status).toBe(401);
  });

  it("revoked key → 401 at once", async () => {
    const { body } = await newKey(userA, ["links:read"]);
    expect((await V1_LINKS.GET(v1("/api/v1/links", { key: body.key }))).status).toBe(200);

    await loginAs(userA);
    const revoke = await REVOKE_KEY(new Request("http://localhost:3000/api/keys/x", { method: "DELETE" }), {
      params: Promise.resolve({ id: body.apiKey.id }),
    });
    expect(revoke.status).toBe(200);
    cookieJar.clear();

    expect((await V1_LINKS.GET(v1("/api/v1/links", { key: body.key }))).status).toBe(401);
  });

  it("valid key without the needed scope → 403", async () => {
    const { body } = await newKey(userA, ["links:read"]);
    const res = await V1_LINKS.POST(
      v1("/api/v1/links", { key: body.key, method: "POST", body: { longUrl: "https://example.com/x" } }),
    );
    expect(res.status).toBe(403);
    expect(await LinkModel.countDocuments({ userId: userA._id })).toBe(0);
  });

  it("user A's key on user B's link → 404 (not 403)", async () => {
    const { body } = await newKey(userA, ["links:read", "analytics:read"]);
    expect((await V1_ONE.GET(v1(`/api/v1/links/${linkB.code}`, { key: body.key }), codeCtx(linkB.code))).status).toBe(404);
    expect(
      (await V1_ANALYTICS.GET(v1(`/api/v1/links/${linkB.code}/analytics`, { key: body.key }), codeCtx(linkB.code)))
        .status,
    ).toBe(404);
  });

  it("a 6th active key for the same user is refused (max 5)", async () => {
    await ApiKeyModel.deleteMany({ userId: userB._id });
    for (let i = 0; i < 5; i++) expect((await newKey(userB, ["links:read"])).res.status).toBe(201);
    const sixth = await newKey(userB, ["links:read"]);
    expect(sixth.res.status).toBe(409);
    expect(sixth.body.error.code).toBe("KEY_LIMIT_REACHED");
  });
});

describe("/api/v1 works with a good key", () => {
  it("creates a link (createdVia api), lists it and reads its analytics", async () => {
    const { body } = await newKey(userA, ["links:read", "links:write", "analytics:read"]);
    const alias = `api-${tag}`;

    const created = await V1_LINKS.POST(
      v1("/api/v1/links", {
        key: body.key,
        method: "POST",
        body: { longUrl: "https://example.com/from-api", alias, title: "From the API" },
      }),
    );
    expect(created.status).toBe(201);
    expect(created.headers.get("x-ratelimit-limit")).toBeTruthy();
    const { link } = await created.json();
    expect(link.code).toBe(alias);
    expect(link.title).toBe("From the API");

    const stored = await LinkModel.findOne({ code: alias }).lean();
    expect(stored.createdVia).toBe("api");
    expect(String(stored.apiKeyId)).toBe(body.apiKey.id);

    const list = await V1_LINKS.GET(v1("/api/v1/links?search=from-api", { key: body.key }));
    expect(list.status).toBe(200);
    expect((await list.json()).links.map((l) => l.code)).toContain(alias);

    const analytics = await V1_ANALYTICS.GET(
      v1(`/api/v1/links/${alias.toUpperCase()}/analytics?range=30`, { key: body.key }),
      codeCtx(alias.toUpperCase()),
    );
    expect(analytics.status).toBe(200);
    const stats = await analytics.json();
    expect(stats.daily).toHaveLength(30);
    expect(stats.totals.clicks).toBe(0);
  });
});
