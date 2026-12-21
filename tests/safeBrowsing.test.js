import { createHash, randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Tests for the link safety check with Google Web Risk (board task CMT-52,
// PRD FR-13, test T14). Google is faked: fetch calls to webrisk.googleapis.com
// get a pretend answer, every other fetch (Upstash Redis) goes through for real.
// If .env.local has a real GOOGLE_WEB_RISK_API_KEY, one extra test asks
// the real Google about its official test URL.

const cookieJar = new Map();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name) => (cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined),
    set: (name, value) => cookieJar.set(name, value),
    delete: (name) => cookieJar.delete(name),
  }),
  headers: async () => new Headers(),
}));

// The routes read the key from the environment, so give them a fake one.
const REAL_KEY = process.env.GOOGLE_WEB_RISK_API_KEY || null;
process.env.GOOGLE_WEB_RISK_API_KEY = "test-key";

const { connectDB } = await import("@/lib/db");
const { getRedis } = await import("@/lib/redis");
const { createToken, AUTH_COOKIE } = await import("@/lib/auth");
const { checkUrlSafety, googleCallsThisMonth, isBlockedDomain, lastGoogleCallFailed, UNSAFE_URL_MESSAGE } =
  await import("@/lib/safeBrowsing");
const { UserModel } = await import("@/models/User");
const { LinkModel } = await import("@/models/Link");
const { POST } = await import("@/app/api/links/route");
const { PATCH } = await import("@/app/api/links/[id]/route");

// Google's official test page: always flagged as malware (testsafebrowsing.appspot.com,
// used in the Web Risk Lookup API docs too).
const GOOGLE_TEST_URL = "http://testsafebrowsing.appspot.com/s/malware.html";

const tag = randomUUID().slice(0, 8);
const prefix = `test-${tag}:`;
const cleanUrl = (n) => `https://example.com/safe-${tag}/${n}`;
let owner;

// ---- Fake Google -------------------------------------------------------------
const realFetch = globalThis.fetch;
let google; // "answer" (flags test URLs only), "down" (HTTP 503) or "offline" (network error)
let googleCalls; // requests Google received: { url, method, params }
let expireInSeconds; // how long Google says a flagged answer may be cached

beforeEach(() => {
  google = "answer";
  googleCalls = [];
  expireInSeconds = 300;
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = String(input instanceof Request ? input.url : input);
    if (!url.startsWith("https://webrisk.googleapis.com/")) return realFetch(input, init);

    googleCalls.push({ url, method: init?.method ?? "GET", params: new URL(url).searchParams });
    if (google === "offline") throw new TypeError("fetch failed");
    if (google === "down") return new Response("Service Unavailable", { status: 503 });
    const asked = googleCalls.at(-1).params.get("uri");
    const flagged = asked.includes("testsafebrowsing.appspot.com/s/");
    const expireTime = new Date(Date.now() + expireInSeconds * 1000).toISOString();
    return Response.json(flagged ? { threat: { threatTypes: ["MALWARE"], expireTime } } : {});
  });
});

afterEach(() => vi.restoreAllMocks());

// The routes use the real cache keys (no prefix), so remember every URL they
// checked and delete those keys afterwards, plus all prefixed test keys.
const routeUrls = new Set();
const cacheKeyFor = (url) => `safe:${createHash("sha256").update(url).digest("hex")}`;

// The routes also write the real call records (webrisk:calls:{month} and
// webrisk:last, read by the cron and /api/health). Put them back afterwards.
const callsKeyNow = () => `webrisk:calls:${new Date().toISOString().slice(0, 7)}`;
let callsBefore, lastBefore;

beforeAll(async () => {
  await connectDB();
  owner = await UserModel.create({ email: `safe-${tag}@comets-test.dev`, passwordHash: "x" });
  callsBefore = await googleCallsThisMonth();
  lastBefore = await getRedis().get("webrisk:last");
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

  const added = (await googleCallsThisMonth()) - callsBefore;
  if (added > 0) await redis.decrby(callsKeyNow(), added);
  if (lastBefore === null) await redis.del("webrisk:last");
  else await redis.set("webrisk:last", lastBefore);
});

// ---- lib/safeBrowsing.js ---------------------------------------------------------

describe("local blocklist (checked before Google)", () => {
  it("blocks other URL shorteners, their subdomains and our own domain", async () => {
    expect(isBlockedDomain("https://bit.ly/abc")).toBe(true);
    expect(isBlockedDomain("https://www.bit.ly/abc")).toBe(true);
    expect(isBlockedDomain("https://BIT.LY./abc")).toBe(true);
    expect(isBlockedDomain("https://tinyurl.com/x")).toBe(true);
    expect(isBlockedDomain(`https://sub.${new URL(process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000").hostname}/x`)).toBe(true);

    expect(await checkUrlSafety("https://bit.ly/abc", { prefix })).toBe("unsafe");
    expect(googleCalls).toHaveLength(0); // Google was never asked
  });

  it("does not block look-alike domains", () => {
    expect(isBlockedDomain("https://notbit.ly/abc")).toBe(false);
    expect(isBlockedDomain("https://example.com/bit.ly")).toBe(false);
  });
});

describe("checkUrlSafety with Google", () => {
  it("flagged URL → unsafe, cached only until Google's expireTime", async () => {
    expect(await checkUrlSafety(GOOGLE_TEST_URL, { prefix })).toBe("unsafe");
    expect(await checkUrlSafety(GOOGLE_TEST_URL, { prefix })).toBe("unsafe");
    expect(googleCalls).toHaveLength(1);

    // Google said 300 seconds, so not the usual 6 hours.
    const key = `${prefix}${cacheKeyFor(GOOGLE_TEST_URL)}`;
    const ttl = await getRedis().ttl(key);
    expect(ttl).toBeGreaterThan(240);
    expect(ttl).toBeLessThanOrEqual(300);
  });

  it("flagged URL with an expireTime already over → unsafe, but not cached", async () => {
    expireInSeconds = -60;
    const url = `http://testsafebrowsing.appspot.com/s/phishing.html?${tag}`;
    expect(await checkUrlSafety(url, { prefix })).toBe("unsafe");
    expect(await checkUrlSafety(url, { prefix })).toBe("unsafe");
    expect(googleCalls).toHaveLength(2); // asked again: nothing was cached
  });

  it("clean URL → safe and cached 6 hours; sends the key, the URL and the threat types", async () => {
    expect(await checkUrlSafety(cleanUrl(1), { prefix })).toBe("safe");
    expect(await checkUrlSafety(cleanUrl(1), { prefix })).toBe("safe");
    expect(googleCalls).toHaveLength(1);

    const [call] = googleCalls;
    expect(call.method).toBe("GET");
    expect(call.url.startsWith("https://webrisk.googleapis.com/v1/uris:search?")).toBe(true);
    expect(call.params.get("key")).toBe("test-key");
    expect(call.params.get("uri")).toBe(cleanUrl(1));
    expect(call.params.getAll("threatTypes")).toEqual(["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE"]);

    const ttl = await getRedis().ttl(`${prefix}${cacheKeyFor(cleanUrl(1))}`);
    expect(ttl).toBeGreaterThan(6 * 60 * 60 - 60);
    expect(ttl).toBeLessThanOrEqual(6 * 60 * 60);
  });

  it("Google down → unchecked, and not cached (asked again next time)", async () => {
    google = "down";
    expect(await checkUrlSafety(cleanUrl(2), { prefix })).toBe("unchecked");
    google = "offline";
    expect(await checkUrlSafety(cleanUrl(2), { prefix })).toBe("unchecked");
    expect(googleCalls).toHaveLength(2);

    google = "answer";
    expect(await checkUrlSafety(cleanUrl(2), { prefix })).toBe("safe");
  });

  it("no API key → unchecked without asking Google", async () => {
    expect(await checkUrlSafety(cleanUrl(3), { apiKey: "", prefix })).toBe("unchecked");
    expect(googleCalls).toHaveLength(0);
  });
});

describe("call records (monthly count for the cron, last result for /api/health)", () => {
  it("counts every call sent to Google, and remembers if the last one worked", async () => {
    const before = await googleCallsThisMonth({ prefix });

    expect(await checkUrlSafety(cleanUrl(30), { prefix })).toBe("safe");
    expect(await googleCallsThisMonth({ prefix })).toBe(before + 1);
    expect(await lastGoogleCallFailed({ prefix })).toBe(false);

    // Answered from the cache: Google is not asked, nothing is counted.
    expect(await checkUrlSafety(cleanUrl(30), { prefix })).toBe("safe");
    expect(await googleCallsThisMonth({ prefix })).toBe(before + 1);

    // A failed call is counted too (it may still be charged), and remembered.
    google = "down";
    expect(await checkUrlSafety(cleanUrl(31), { prefix })).toBe("unchecked");
    expect(await googleCallsThisMonth({ prefix })).toBe(before + 2);
    expect(await lastGoogleCallFailed({ prefix })).toBe(true);

    google = "answer";
    expect(await checkUrlSafety(cleanUrl(31), { prefix })).toBe("safe");
    expect(await lastGoogleCallFailed({ prefix })).toBe(false);

    // The counter deletes itself after about 40 days.
    const month = new Date().toISOString().slice(0, 7);
    const ttl = await getRedis().ttl(`${prefix}webrisk:calls:${month}`);
    expect(ttl).toBeGreaterThan(39 * 24 * 60 * 60);
  });

  it("counts per month", async () => {
    const nextYear = new Date(Date.UTC(new Date().getUTCFullYear() + 1, 0, 15));
    expect(await googleCallsThisMonth({ now: nextYear, prefix })).toBe(0);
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

  it("T14: Google's test URL is rejected with 422 and nothing is saved", async () => {
    const before = await LinkModel.countDocuments({ longUrl: GOOGLE_TEST_URL });
    const { res, body } = await create(GOOGLE_TEST_URL);
    expect(res.status).toBe(422);
    expect(body.error).toEqual({ code: "UNSAFE_URL", message: UNSAFE_URL_MESSAGE });
    expect(await LinkModel.countDocuments({ longUrl: GOOGLE_TEST_URL })).toBe(before);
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

  it("Google down → the link is still created, as unchecked", async () => {
    google = "down";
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

    const flagged = await edit(link._id, GOOGLE_TEST_URL);
    expect(flagged.res.status).toBe(422);
    expect(flagged.body.error.code).toBe("UNSAFE_URL");
    expect((await LinkModel.findById(link._id).lean()).longUrl).toBe(cleanUrl(20));

    google = "down";
    const unchecked = await edit(link._id, cleanUrl(21));
    expect(unchecked.res.status).toBe(200);
    expect((await LinkModel.findById(link._id).lean()).safetyStatus).toBe("unchecked");

    google = "answer";
    const ok = await edit(link._id, cleanUrl(22));
    expect(ok.res.status).toBe(200);
    const saved = await LinkModel.findById(link._id).lean();
    expect(saved).toMatchObject({ longUrl: cleanUrl(22), safetyStatus: "safe" });
  });
});

// ---- Real Google (only with a real key in .env.local) ------------------------------

describe.skipIf(!REAL_KEY)("real Google Web Risk", () => {
  it("T14: flags Google's own test URL", async () => {
    vi.restoreAllMocks(); // real fetch, real Google
    // Own prefix: the fake Google's answer for this URL is still in the cache.
    expect(await checkUrlSafety(GOOGLE_TEST_URL, { apiKey: REAL_KEY, prefix: `${prefix}real:` })).toBe("unsafe");
  });
});
