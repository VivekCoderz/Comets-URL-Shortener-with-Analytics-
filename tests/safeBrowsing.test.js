import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Tests for the link safety check with Cloudflare's malware and phishing filter
// (board task CMT-52, PRD FR-13, test T14). Cloudflare is faked: fetch calls to
// security.cloudflare-dns.com get a pretend answer, every other fetch (Upstash
// Redis) goes through for real.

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
const { checkUrlSafety, isBlockedDomain, lastLookupFailed, UNSAFE_URL_MESSAGE } = await import("@/lib/safeBrowsing");
const { UserModel } = await import("@/models/User");
const { LinkModel } = await import("@/models/Link");
const { POST } = await import("@/app/api/links/route");
const { PATCH } = await import("@/app/api/links/[id]/route");

// Cloudflare's official test domain: always on its malware list.
const FLAGGED_HOST = "malware.testcategory.com";

const tag = randomUUID().slice(0, 8);
const prefix = `test-${tag}:`;
const FLAGGED_URL = `https://${FLAGGED_HOST}/${tag}`;
// Answers are cached per domain, so every test gets its own domain.
const hostFor = (n) => `n${n}-${tag}.example.com`;
const cleanUrl = (n) => `https://${hostFor(n)}/safe-${tag}?secret=1`;
let owner;

// ---- Fake Cloudflare -----------------------------------------------------------
const realFetch = globalThis.fetch;
let cloudflare; // "answer" (flags the test domain only), "down" (HTTP 503) or "offline" (network error)
let dnsStatus; // DNS result for clean domains: 0 found, 2 broken, 3 no such domain, 5 refused
let lookups; // requests Cloudflare received: { url, params, headers }

beforeEach(() => {
  cloudflare = "answer";
  dnsStatus = 0;
  lookups = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = String(input instanceof Request ? input.url : input);
    if (!url.startsWith("https://security.cloudflare-dns.com/")) return realFetch(input, init);

    lookups.push({ url, params: new URL(url).searchParams, headers: new Headers(init?.headers) });
    if (cloudflare === "offline") throw new TypeError("fetch failed");
    if (cloudflare === "down") return new Response("Service Unavailable", { status: 503 });
    const name = lookups.at(-1).params.get("name");
    if (name === FLAGGED_HOST) return Response.json({ Status: 0, Answer: [{ name, type: 1, TTL: 60, data: "0.0.0.0" }] });
    if (dnsStatus !== 0) return Response.json({ Status: dnsStatus });
    return Response.json({ Status: 0, Answer: [{ name, type: 1, TTL: 60, data: "93.184.216.34" }] });
  });
});

afterEach(() => vi.restoreAllMocks());

// The routes use the real cache keys (no prefix), so remember every URL they
// checked and delete those keys afterwards, plus all prefixed test keys.
const routeUrls = new Set();
const cacheKeyFor = (url) => `safe:host:${new URL(url).hostname}`;

// The routes also write the real last result (linkcheck:last, read by
// /api/health). Put it back afterwards.
let lastBefore;

beforeAll(async () => {
  await connectDB();
  owner = await UserModel.create({ email: `safe-${tag}@comets-test.dev`, passwordHash: "x" });
  lastBefore = await getRedis().get("linkcheck:last");
});

afterAll(async () => {
  await LinkModel.deleteMany({ longUrl: { $regex: tag } });
  await LinkModel.deleteMany({ userId: owner._id });
  await UserModel.deleteOne({ _id: owner._id });

  const redis = getRedis();
  const keys = [...routeUrls].map(cacheKeyFor);
  let cursor = 0;
  do {
    const [next, found] = await redis.scan(cursor, { match: `${prefix}*`, count: 1000 });
    cursor = Number(next);
    keys.push(...found);
  } while (cursor !== 0);
  if (keys.length) await redis.del(...keys);

  if (lastBefore === null) await redis.del("linkcheck:last");
  else await redis.set("linkcheck:last", lastBefore);
});

// ---- lib/safeBrowsing.js ---------------------------------------------------------

describe("local blocklist (checked before Cloudflare)", () => {
  it("blocks other URL shorteners, their subdomains and our own domain", async () => {
    expect(isBlockedDomain("https://bit.ly/abc")).toBe(true);
    expect(isBlockedDomain("https://www.bit.ly/abc")).toBe(true);
    expect(isBlockedDomain("https://BIT.LY./abc")).toBe(true);
    expect(isBlockedDomain("https://tinyurl.com/x")).toBe(true);
    expect(isBlockedDomain(`https://sub.${new URL(process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000").hostname}/x`)).toBe(true);

    expect(await checkUrlSafety("https://bit.ly/abc", { prefix })).toBe("unsafe");
    expect(lookups).toHaveLength(0); // Cloudflare was never asked
  });

  it("does not block look-alike domains", () => {
    expect(isBlockedDomain("https://notbit.ly/abc")).toBe(false);
    expect(isBlockedDomain("https://example.com/bit.ly")).toBe(false);
  });
});

describe("checkUrlSafety with Cloudflare", () => {
  it("domain on Cloudflare's list → unsafe, and cached", async () => {
    expect(await checkUrlSafety(FLAGGED_URL, { prefix })).toBe("unsafe");
    expect(await checkUrlSafety(FLAGGED_URL, { prefix })).toBe("unsafe");
    expect(lookups).toHaveLength(1);
  });

  it("clean domain → safe and cached 6 hours; only the domain is sent, never the full URL", async () => {
    expect(await checkUrlSafety(cleanUrl(1), { prefix })).toBe("safe");
    expect(await checkUrlSafety(`https://${hostFor(1).toUpperCase()}/another-page`, { prefix })).toBe("safe");
    expect(lookups).toHaveLength(1); // same domain: answered from the cache

    const [call] = lookups;
    expect(call.params.get("name")).toBe(hostFor(1));
    expect(call.params.get("type")).toBe("A");
    expect(call.headers.get("accept")).toBe("application/dns-json");
    expect(call.url).not.toContain("secret");

    const ttl = await getRedis().ttl(`${prefix}${cacheKeyFor(cleanUrl(1))}`);
    expect(ttl).toBeGreaterThan(6 * 60 * 60 - 60);
    expect(ttl).toBeLessThanOrEqual(6 * 60 * 60);
  });

  it("Cloudflare down → unchecked, and not cached (asked again next time)", async () => {
    cloudflare = "down";
    expect(await checkUrlSafety(cleanUrl(2), { prefix })).toBe("unchecked");
    cloudflare = "offline";
    expect(await checkUrlSafety(cleanUrl(2), { prefix })).toBe("unchecked");
    expect(lookups).toHaveLength(2);

    cloudflare = "answer";
    expect(await checkUrlSafety(cleanUrl(2), { prefix })).toBe("safe");
  });

  it("a missing or broken domain is not on the list → safe; a refused lookup → unchecked", async () => {
    dnsStatus = 3;
    expect(await checkUrlSafety(cleanUrl(3), { prefix })).toBe("safe");
    dnsStatus = 2;
    expect(await checkUrlSafety(cleanUrl(4), { prefix })).toBe("safe");
    dnsStatus = 5;
    expect(await checkUrlSafety(cleanUrl(5), { prefix })).toBe("unchecked");
  });

  it("a name DNS can't have → safe without asking (it must not stay unchecked forever)", async () => {
    expect(await checkUrlSafety(`https://${"a".repeat(64)}.com/`, { prefix })).toBe("safe");
    expect(await checkUrlSafety("https://a..b.com/", { prefix })).toBe("safe");
    expect(lookups).toHaveLength(0);
  });

  it("remembers if the last lookup worked (for /api/health)", async () => {
    cloudflare = "down";
    expect(await checkUrlSafety(cleanUrl(6), { prefix })).toBe("unchecked");
    expect(await lastLookupFailed({ prefix })).toBe(true);
    cloudflare = "answer";
    expect(await checkUrlSafety(cleanUrl(6), { prefix })).toBe("safe");
    expect(await lastLookupFailed({ prefix })).toBe(false);
  });
});

// ---- Routes ------------------------------------------------------------------

async function create(longUrl) {
  routeUrls.add(longUrl);
  const res = await POST(
    new Request("http://localhost:3000/api/links", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ longUrl }),
    }),
  );
  return { res, body: await res.json() };
}

async function edit(id, longUrl) {
  routeUrls.add(longUrl);
  const res = await PATCH(
    new Request(`http://localhost:3000/api/links/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ longUrl }),
    }),
    { params: Promise.resolve({ id: String(id) }) },
  );
  return { res, body: await res.json() };
}

describe("POST /api/links", () => {
  beforeEach(() => cookieJar.clear()); // guest: no daily-limit counter without an IP

  it("T14: a URL on Cloudflare's test domain is rejected with 422 and nothing is saved", async () => {
    const before = await LinkModel.countDocuments({ longUrl: FLAGGED_URL });
    const { res, body } = await create(FLAGGED_URL);
    expect(res.status).toBe(422);
    expect(body.error).toEqual({ code: "UNSAFE_URL", message: UNSAFE_URL_MESSAGE });
    expect(await LinkModel.countDocuments({ longUrl: FLAGGED_URL })).toBe(before);
  });

  it("a link to another shortener is rejected with 422", async () => {
    const { res } = await create(`https://bit.ly/${tag}`);
    expect(res.status).toBe(422);
  });

  it("a clean URL is saved as safe", async () => {
    const { res, body } = await create(cleanUrl(10));
    expect(res.status).toBe(201);
    const saved = await LinkModel.findById(body.link.id).lean();
    expect(saved.safetyStatus).toBe("safe");
    expect(saved.safetyCheckedAt).toBeInstanceOf(Date);
  });

  it("Cloudflare down → the link is still created, as unchecked", async () => {
    cloudflare = "down";
    const { res, body } = await create(cleanUrl(11));
    expect(res.status).toBe(201);
    const saved = await LinkModel.findById(body.link.id).lean();
    expect(saved.safetyStatus).toBe("unchecked");
    expect(saved.safetyCheckedAt ?? null).toBeNull();
  });
});

describe("PATCH /api/links/[id]", () => {
  it("a flagged new destination → 422 and the link is unchanged", async () => {
    cookieJar.set(AUTH_COOKIE, await createToken(owner._id));
    const link = await LinkModel.create({
      userId: owner._id,
      code: `s${tag}`,
      longUrl: cleanUrl(20),
      createdVia: "dashboard",
      safetyStatus: "safe",
    });

    const flagged = await edit(link._id, FLAGGED_URL);
    expect(flagged.res.status).toBe(422);
    expect(flagged.body.error.code).toBe("UNSAFE_URL");
    expect((await LinkModel.findById(link._id).lean()).longUrl).toBe(cleanUrl(20));

    cloudflare = "down";
    const unchecked = await edit(link._id, cleanUrl(21));
    expect(unchecked.res.status).toBe(200);
    expect((await LinkModel.findById(link._id).lean()).safetyStatus).toBe("unchecked");

    cloudflare = "answer";
    const ok = await edit(link._id, cleanUrl(22));
    expect(ok.res.status).toBe(200);
    const saved = await LinkModel.findById(link._id).lean();
    expect(saved).toMatchObject({ longUrl: cleanUrl(22), safetyStatus: "safe" });
  });
});
