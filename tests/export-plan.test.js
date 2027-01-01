import { randomUUID } from "node:crypto";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

// CSV export (Pro), CSV injection escaping, plan switching (PRD FR-15).

const cookieJar = new Map();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name) =>
      cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined,
    set: (name, value) => cookieJar.set(name, value),
    delete: (name) => cookieJar.delete(name),
  }),
  headers: async () => new Headers(),
}));

const { connectDB } = await import("@/lib/db");
const { createToken, AUTH_COOKIE } = await import("@/lib/auth");
const { csvCell, toCsv } = await import("@/lib/csv");
const { istDay } = await import("@/lib/time");
const { PLANS } = await import("@/lib/plans");
const { UserModel } = await import("@/models/User");
const { LinkModel } = await import("@/models/Link");
const { DailyStatModel } = await import("@/models/DailyStat");
const { ApiKeyModel } = await import("@/models/ApiKey");
const { GET: EXPORT } =
  await import("@/app/api/links/[id]/analytics/export/route");
const { POST: SET_PLAN } = await import("@/app/api/billing/plan/route");

const tag = randomUUID().slice(0, 8);
let user, link;

const exportReq = (id) =>
  EXPORT(
    new Request(
      `http://localhost:3000/api/links/${id}/analytics/export?range=7`,
    ),
    {
      params: Promise.resolve({ id: String(id) }),
    },
  );
// The route reads the clock (the free launch offer ends on 31 Jan 2027,
// lib/plans.js), so the switch happens on a date inside the offer.
async function setPlan(plan) {
  const previousToken = cookieJar.get(AUTH_COOKIE);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-25T12:00:00+05:30"));
  try {
    cookieJar.set(AUTH_COOKIE, await createToken(user._id)); // signed at the same date
    return await SET_PLAN(
      new Request("http://localhost:3000/api/billing/plan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ plan }),
      }),
    );
  } finally {
    vi.useRealTimers();
    if (previousToken) cookieJar.set(AUTH_COOKIE, previousToken);
    else cookieJar.delete(AUTH_COOKIE);
  }
}

beforeAll(async () => {
  await connectDB();
  user = await UserModel.create({
    email: `export-${tag}@comets-test.dev`,
    passwordHash: "unused",
    // Google-linked, so the free Pro launch offer is allowed (tests/sec-pro-gate.test.js).
    googleId: `g-export-${tag}`,
  });
  link = await LinkModel.create({
    userId: user._id,
    code: `exp-${tag}`,
    longUrl: "https://example.com/",
    createdVia: "dashboard",
  });
  await DailyStatModel.create({
    linkId: link._id,
    userId: user._id,
    day: istDay(new Date()),
    clicks: 3,
    uniqueClicks: 2,
    qrClicks: 1,
    refreshes: 4,
    byReferrer: { instagram_com: 2, "=HYPERLINK(evil)": 1 },
    byCountry: { IN: 3 },
  });
  await ApiKeyModel.create({
    userId: user._id,
    name: "k",
    keyPrefix: "sk_abcde",
    keyHash: `h-${tag}`,
    scopes: ["links:read"],
  });
});

beforeEach(async () => {
  cookieJar.clear();
  cookieJar.set(AUTH_COOKIE, await createToken(user._id));
});

afterAll(async () => {
  await DailyStatModel.deleteMany({ linkId: link?._id });
  await ApiKeyModel.deleteMany({ userId: user?._id });
  await LinkModel.deleteMany({ userId: user?._id });
  await UserModel.deleteOne({ _id: user?._id });
});

describe("csvCell", () => {
  it("neutralises spreadsheet formulas (CSV injection)", () => {
    expect(csvCell("=1+1")).toBe("'=1+1");
    expect(csvCell("+cmd")).toBe("'+cmd");
    expect(csvCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(csvCell("-2")).toBe("'-2");
    expect(csvCell("instagram.com")).toBe("instagram.com");
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
    expect(toCsv([["a", 1]])).toBe("﻿a,1\r\n");
  });
});

describe("plans and CSV export", () => {
  it("Free users get 403 PLAN_REQUIRED", async () => {
    const res = await exportReq(link._id);
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe("PLAN_REQUIRED");
  });

  it("switching to Pro (free launch offer) raises the limits at once", async () => {
    const res = await setPlan("pro");
    expect(res.status).toBe(200);
    const fresh = await UserModel.findById(user._id).lean();
    expect(fresh.plan).toBe("pro");
    expect(fresh.dailyLinkLimit).toBe(PLANS.pro.dailyLinks);
    const key = await ApiKeyModel.findOne({ userId: user._id }).lean();
    expect(key.rateLimitPerMin).toBe(PLANS.pro.apiPerMinute);
  });

  it("Pro users download a CSV with daily rows and escaped breakdowns", async () => {
    const res = await exportReq(link._id);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/csv");
    expect(res.headers.get("content-disposition")).toContain(
      `comets-exp-${tag}-7d.csv`,
    );
    const text = await res.text();
    expect(text).toContain("day,clicks,unique_visitors,qr_scans,refreshes");
    expect(text).toContain(`${istDay(new Date())},3,2,1,4`);
    expect(text).toContain("referrer,instagram.com,2");
    expect(text).not.toMatch(/\n=HYPERLINK/);
  });

  it("someone else's link is a 404", async () => {
    const res = await exportReq("000000000000000000000000");
    expect(res.status).toBe(404);
  });

  it("Business has its own limits and can export too", async () => {
    expect(PLANS.business.csvExport).toBe(true);
    const res = await setPlan("business");
    expect(res.status).toBe(200);
    const fresh = await UserModel.findById(user._id).lean();
    expect(fresh.plan).toBe("business");
    expect(fresh.dailyLinkLimit).toBe(PLANS.business.dailyLinks);
    const key = await ApiKeyModel.findOne({ userId: user._id }).lean();
    expect(key.rateLimitPerMin).toBe(PLANS.business.apiPerMinute);
    expect((await exportReq(link._id)).status).toBe(200);
  });

  it("an unknown plan is refused and switching back to Free works", async () => {
    expect((await setPlan("gold")).status).toBe(400);
    expect((await setPlan("free")).status).toBe(200);
    expect((await UserModel.findById(user._id).lean()).dailyLinkLimit).toBe(
      PLANS.free.dailyLinks,
    );
  });
});
