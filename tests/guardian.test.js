import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// Link Guardian API (GET /api/guardian, POST /api/guardian/scan) and the
// public abuse report (POST /api/report). Real MongoDB + Redis, fake cookies.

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
const { hashIp } = await import("@/lib/rateLimit");
const { codeFromInput } = await import("@/lib/links");
const { UserModel } = await import("@/models/User");
const { LinkModel } = await import("@/models/Link");
const { AbuseReportModel } = await import("@/models/AbuseReport");
const { GET: GUARDIAN } = await import("@/app/api/guardian/route");
const { POST: SCAN } = await import("@/app/api/guardian/scan/route");
const { POST: REPORT } = await import("@/app/api/report/route");

const tag = randomUUID().slice(0, 8);
const ips = [`10.9.${tag.charCodeAt(0)}.1`, `10.9.${tag.charCodeAt(1)}.2`];
let owner, stranger, safe, phishy;

function report(body, ip = ips[0]) {
  return REPORT(
    new Request("http://localhost:3000/api/report", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": ip },
      body: JSON.stringify(body),
    }),
  );
}

beforeAll(async () => {
  await connectDB();
  owner = await UserModel.create({ email: `g-owner-${tag}@comets-test.dev`, name: "Owner", passwordHash: "x" });
  stranger = await UserModel.create({ email: `g-other-${tag}@comets-test.dev`, name: "Other", passwordHash: "x" });
  // Made without risk (like links from before Link Guardian): GET scores them.
  safe = await LinkModel.create({ userId: owner._id, code: `gs${tag}`, longUrl: "https://example.com/fest", createdVia: "dashboard" });
  phishy = await LinkModel.create({
    userId: owner._id,
    code: `gp${tag}`,
    longUrl: "https://paypal-login-secure-update.xyz/verify",
    createdVia: "dashboard",
  });
  await LinkModel.create({ userId: stranger._id, code: `gx${tag}`, longUrl: "http://1.2.3.4/login.exe", createdVia: "dashboard" });
});

afterAll(async () => {
  const links = await LinkModel.find({ code: { $regex: tag } }).distinct("_id");
  await AbuseReportModel.deleteMany({ linkId: { $in: links } });
  await LinkModel.deleteMany({ _id: { $in: links } });
  await UserModel.deleteMany({ _id: { $in: [owner._id, stranger._id] } });
  const redis = getRedis();
  await Promise.all([...ips.map((ip) => redis.del(`report:${hashIp(ip)}`)), redis.del(`guardian-scan:${owner._id}`)]);
});

describe("codeFromInput", () => {
  it("takes the code from a short URL or plain code", () => {
    expect(codeFromInput("https://cometurl.vercel.app/Fest-2026?x=1")).toBe("fest-2026");
    expect(codeFromInput("cometurl.vercel.app/abc")).toBe("abc");
    expect(codeFromInput("  Abc ")).toBe("abc");
  });
});

describe("POST /api/report", () => {
  it("records a report and counts each person once", async () => {
    const first = await report({ link: `https://cometurl.vercel.app/${phishy.code.toUpperCase()}`, reason: "phishing", details: "Asks for my PayPal password" });
    expect(first.status).toBe(201);
    const again = await report({ link: phishy.code, reason: "scam" });
    expect(again.status).toBe(201);
    expect((await LinkModel.findById(phishy._id)).reportCount).toBe(1);
    expect(await AbuseReportModel.countDocuments({ linkId: phishy._id })).toBe(1);
  });

  it("checks the input and unknown links", async () => {
    expect((await report({ link: phishy.code, reason: "nope" })).status).toBe(400);
    expect((await report({ reason: "spam" })).status).toBe(400);
    const missing = await report({ link: `zz-not-a-link-${tag}`, reason: "spam" });
    expect(missing.status).toBe(404);
  });

  it("limits each person to 5 reports an hour", async () => {
    const ip = ips[1];
    for (let i = 0; i < 5; i += 1) await report({ link: `no-such-${tag}-${i}`, reason: "spam" }, ip);
    const res = await report({ link: phishy.code, reason: "spam" }, ip);
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBeTruthy();
  });
});

describe("GET /api/guardian", () => {
  it("needs a login", async () => {
    cookieJar.clear();
    expect((await GUARDIAN()).status).toBe(401);
  });

  it("scores old links and shows only the user's own", async () => {
    cookieJar.set(AUTH_COOKIE, await createToken(owner._id));
    const body = await (await GUARDIAN()).json();
    expect(body.summary.total).toBe(2);
    expect(body.summary.high).toBe(1);
    expect(body.summary.reported).toBe(1);
    expect(body.risky[0].code).toBe(phishy.code);
    expect(body.risky[0].risk.reasons.length).toBeGreaterThan(0);
    expect(body.risky.map((l) => l.code)).not.toContain(`gx${tag}`);
    expect(body.reports).toHaveLength(1);
    expect(body.reports[0]).toMatchObject({ code: phishy.code, reason: "phishing" });
    expect(body.reports[0]).not.toHaveProperty("ipHash");
    expect((await LinkModel.findById(safe._id)).risk.level).toBe("low");
  });
});

describe("POST /api/guardian/scan", () => {
  it("rescans the user's links, once a minute", async () => {
    cookieJar.set(AUTH_COOKIE, await createToken(owner._id));
    const res = await SCAN();
    expect(res.status).toBe(200);
    expect((await res.json()).scanned).toBe(2);
    expect((await SCAN()).status).toBe(429);
  });
});
