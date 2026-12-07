import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Bulk shortening (POST /api/links/bulk), the CSV export of all links
// (GET /api/links/export) and the browser-side parser (lib/bulk.js).
// Real MongoDB and Redis from .env.local, fake cookie jar (like tests/links.test.js).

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
const { createToken, AUTH_COOKIE } = await import("@/lib/auth");
const { getRedis } = await import("@/lib/redis");
const { parseBulkInput, splitCsvLine } = await import("@/lib/bulk");
const { UserModel } = await import("@/models/User");
const { LinkModel } = await import("@/models/Link");
const { AuditLogModel } = await import("@/models/AuditLog");
const { POST: BULK } = await import("@/app/api/links/bulk/route");
const { GET: EXPORT } = await import("@/app/api/links/export/route");

const tag = randomUUID().slice(0, 8); // makes this run's emails, URLs and aliases unique
const url = (path) => `https://example.com/${tag}/${path}`;
let alice, bob, carol, dave;

async function makeUser(name, extra = {}) {
  return UserModel.create({
    email: `bulk-${name}-${tag}@comets-test.dev`,
    name,
    passwordHash: "not-used-in-these-tests",
    ...extra,
  });
}

async function loginAs(user) {
  cookieJar.set(AUTH_COOKIE, await createToken(user._id));
}

async function bulk(body) {
  const res = await BULK(
    new Request("http://localhost:3000/api/links/bulk", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
  return { res, body: await res.json() };
}

beforeAll(async () => {
  await connectDB();
  alice = await makeUser("alice");
  bob = await makeUser("bob");
  carol = await makeUser("carol", { dailyLinkLimit: 2 }); // daily limit test
  dave = await makeUser("dave"); // rate limit test
});

beforeEach(() => cookieJar.clear());

afterAll(async () => {
  const ids = [alice, bob, carol, dave].map((user) => user?._id);
  const redis = getRedis();
  for (const id of ids) {
    const keys = [`rl:bulk:${id}`, ...(await redis.keys(`rl:create:${id}:*`))];
    await redis.del(...keys);
  }
  await LinkModel.deleteMany({ userId: { $in: ids } });
  await AuditLogModel.deleteMany({ userId: { $in: ids } });
  await UserModel.deleteMany({ _id: { $in: ids } });
});

describe("POST /api/links/bulk", () => {
  it("needs a login", async () => {
    const { res, body } = await bulk({ items: [{ longUrl: url("guest") }] });
    expect(res.status).toBe(401);
    expect(body.error.code).toBe("UNAUTHORIZED");
  });

  it("refuses a body that is not 1 to 100 items", async () => {
    await loginAs(alice);
    for (const body of [{}, { items: [] }, { items: "x" }, { items: [{ alias: "abc" }] }]) {
      const { res, body: answer } = await bulk(body);
      expect(res.status).toBe(400);
      expect(answer.error.code).toBe("VALIDATION_ERROR");
    }
    const tooMany = Array.from({ length: 101 }, (_, i) => ({ longUrl: url(`many-${i}`) }));
    const { res } = await bulk({ items: tooMany });
    expect(res.status).toBe(400);
    expect(await LinkModel.countDocuments({ userId: alice._id })).toBe(0);
  });

  it("creates the good items and reports each bad one", async () => {
    await LinkModel.create({ userId: bob._id, code: `taken-${tag}`, longUrl: url("bob"), createdVia: "dashboard" });
    await loginAs(alice);
    const { res, body } = await bulk({
      items: [
        { longUrl: url("one") },
        { longUrl: "not a url" },
        { longUrl: "https://bit.ly/abc" }, // another shortener: blocked
        { longUrl: url("two"), alias: "api" }, // reserved
        { longUrl: url("three"), alias: `taken-${tag}` }, // bob has it
        { longUrl: url("four"), alias: `Mine-${tag}` },
        { longUrl: url("one") }, // same URL again: the existing link comes back
        { longUrl: url("five"), alias: "" }, // empty alias = no alias
      ],
    });
    expect(res.status).toBe(200);
    const codes = body.results.map((r) => (r.ok ? "ok" : r.error.code));
    expect(codes).toEqual([
      "ok", "INVALID_URL", "UNSAFE_URL", "RESERVED_ALIAS", "ALIAS_TAKEN", "ok", "ok", "ok",
    ]);
    expect(body.results.map((r) => r.index)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(body.results[5]).toMatchObject({ code: `mine-${tag}`, shortUrl: expect.stringMatching(new RegExp(`/mine-${tag}$`)) });
    expect(body.results[6]).toMatchObject({ existing: true, code: body.results[0].code });
    expect(body.results[1].error.message).toEqual(expect.any(String));
    expect(body.counts).toEqual({ total: 8, created: 3, existing: 1, failed: 4 });
    expect(body.quota).toMatchObject({ limit: 50, used: 3, remaining: 47 });
    expect(await LinkModel.countDocuments({ userId: alice._id })).toBe(3);

    const entry = await AuditLogModel.findOne({ userId: alice._id, action: "link.bulk_created" }).lean();
    expect(entry.details).toEqual(body.counts);
  });

  it("stops at the daily limit: the rest fail cleanly and nothing more is created", async () => {
    await loginAs(carol); // 2 links a day
    const { res, body } = await bulk({
      items: [1, 2, 3, 4].map((n) => ({ longUrl: url(`carol-${n}`) })),
    });
    expect(res.status).toBe(200);
    expect(body.results.map((r) => r.ok)).toEqual([true, true, false, false]);
    for (const r of body.results.slice(2)) expect(r.error.code).toBe("DAILY_LIMIT_REACHED");
    expect(body.counts).toMatchObject({ created: 2, failed: 2 });
    expect(body.quota.remaining).toBe(0);
    expect(await LinkModel.countDocuments({ userId: carol._id })).toBe(2);
  });

  it("allows 5 bulk requests a minute, then 429 with Retry-After", async () => {
    await loginAs(dave);
    for (let i = 0; i < 5; i++) {
      const { res } = await bulk({ items: [{ longUrl: "nope" }] });
      expect(res.status).toBe(200);
    }
    const { res, body } = await bulk({ items: [{ longUrl: url("dave") }] });
    expect(res.status).toBe(429);
    expect(body.error.code).toBe("RATE_LIMITED");
    expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(await LinkModel.countDocuments({ userId: dave._id })).toBe(0);
  });
});

describe("GET /api/links/export", () => {
  it("needs a login", async () => {
    expect((await EXPORT()).status).toBe(401);
  });

  it("gives only my non-deleted links, with formulas escaped", async () => {
    await LinkModel.create([
      { userId: bob._id, code: `bobf-${tag}`, longUrl: url("bob-formula"), title: "=HYPERLINK(\"evil\")", createdVia: "dashboard" },
      { userId: bob._id, code: `bobo-${tag}`, longUrl: url("bob-off"), isActive: false, totalClicks: 7, createdVia: "dashboard" },
      { userId: bob._id, code: `bobd-${tag}`, longUrl: url("bob-deleted"), isDeleted: true, createdVia: "dashboard" },
      { userId: alice._id, code: `alix-${tag}`, longUrl: url("alice-x"), createdVia: "dashboard" },
    ]);
    await loginAs(bob);
    const res = await EXPORT();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/csv");
    expect(res.headers.get("content-disposition")).toMatch(/attachment; filename="comets-links-\d{4}-\d{2}-\d{2}\.csv"/);

    const lines = (await res.text()).replace(/^﻿/, "").trim().split("\r\n");
    expect(lines[0]).toBe("short_url,destination,title,created,total_clicks,status");
    const text = lines.join("\n");
    // Bob's three live links (incl. the one from the bulk test), never Alice's or the deleted one.
    expect(lines).toHaveLength(4);
    expect(text).not.toContain("alice-x");
    expect(text).not.toContain("bob-deleted");
    expect(text).toContain(`"'=HYPERLINK(""evil"")"`);
    expect(text).not.toMatch(/,=HYPERLINK/);
    const off = lines.find((line) => line.includes("bob-off"));
    const [shortUrl, destination, title, created, clicks, status] = off.split(",");
    expect(shortUrl.endsWith(`/bobo-${tag}`)).toBe(true);
    expect([destination, title, clicks, status]).toEqual([url("bob-off"), "", "7", "disabled"]);
    expect(new Date(created).toString()).not.toBe("Invalid Date");
  });
});

describe("parseBulkInput (browser)", () => {
  it("reads one URL per line, an optional alias, and skips a header", () => {
    const rows = parseBulkInput("url,alias\nhttps://a.example/x, my-link\n\nhttps://b.example/y\n");
    expect(rows).toEqual([
      { line: 2, longUrl: "https://a.example/x", alias: "my-link", problem: null },
      { line: 4, longUrl: "https://b.example/y", alias: "", problem: null },
    ]);
  });

  it("keeps commas that belong to the URL and reads quoted CSV cells", () => {
    expect(parseBulkInput("https://a.example/?tags=a,b=c")[0]).toMatchObject({
      longUrl: "https://a.example/?tags=a,b=c",
      alias: "",
    });
    expect(parseBulkInput('"https://a.example/?t=a,b",sale-day')[0]).toMatchObject({
      longUrl: "https://a.example/?t=a,b",
      alias: "sale-day",
    });
    expect(splitCsvLine('"say ""hi""",x')).toEqual(['say "hi"', "x"]);
  });

  it("flags obvious mistakes", () => {
    const rows = parseBulkInput("not a url\nhttps://a.example,api\nhttps://b.example,fest\nhttps://c.example,FEST");
    expect(rows.map((row) => Boolean(row.problem))).toEqual([true, true, false, true]);
    expect(rows[3].problem).toMatch(/twice/);
  });
});
