import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Visits to our own site (POST /api/visit, lib/siteVisits.js) and what the
// admin page shows of them (lib/adminTraffic.js).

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
const { recordVisit, sitePath, VISIT_GAP_MS } = await import("@/lib/siteVisits");
const { getJourney, getLive, getTraffic } = await import("@/lib/adminTraffic");
const { cleanTag, detectSource, sourceFromDomain } = await import("@/lib/trafficSource");
const { UserModel } = await import("@/models/User");
const { SiteEventModel } = await import("@/models/SiteEvent");
const { SiteVisitorModel } = await import("@/models/SiteVisitor");
const { POST } = await import("@/app/api/visit/route");
const { GET: LIVE } = await import("@/app/api/admin/live/route");
const { GET: TRAFFIC } = await import("@/app/api/admin/traffic/route");

const CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";
const tag = randomUUID().slice(0, 8);
const savedAdminEmails = process.env.ADMIN_EMAILS;
let admin, member, ip;

function visitRequest(body, { userAgent = CHROME, headers = {} } = {}) {
  return new Request("http://localhost:3000/api/visit", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      host: "localhost:3000",
      "user-agent": userAgent,
      "x-forwarded-for": ip,
      "x-vercel-ip-country": "IN",
      "x-vercel-ip-city": "New%20Delhi",
      ...headers,
    },
    body: JSON.stringify(body),
  });
}
const view = (path, more = {}) => ({ type: "view", path, ...more });
const record = (body, user = null, now = new Date()) => recordVisit(visitRequest(body), user, body, now);

async function as(user, handler, request) {
  cookieJar.clear();
  if (user) cookieJar.set(AUTH_COOKIE, await createToken(user._id));
  return handler(request);
}

beforeAll(async () => {
  process.env.ADMIN_EMAILS = `admin-${tag}@comets-test.dev`;
  await connectDB();
  await Promise.all([SiteEventModel.init(), SiteVisitorModel.init()]);
  admin = await UserModel.create({ email: `admin-${tag}@comets-test.dev`, googleId: `g-admin-${tag}` });
  member = await UserModel.create({ email: `member-${tag}@comets-test.dev`, passwordHash: "unused" });
});

// Every test is another visitor, with a hash nobody else has.
const hashes = new Set();
beforeEach(() => {
  ip = `test-${randomUUID()}`;
});

async function myVisitor(filter = {}) {
  const { makeVisitorHash } = await import("@/lib/enrich");
  const visitorHash = makeVisitorHash({ ip, userAgent: CHROME });
  hashes.add(visitorHash);
  return SiteVisitorModel.find({ visitorHash, ...filter }).lean();
}

afterAll(async () => {
  if (savedAdminEmails === undefined) delete process.env.ADMIN_EMAILS;
  else process.env.ADMIN_EMAILS = savedAdminEmails;
  const mine = { $or: [{ visitorHash: { $in: [...hashes] } }, { userId: { $in: [admin._id, member._id] } }] };
  await Promise.all([
    SiteEventModel.deleteMany(mine),
    SiteVisitorModel.deleteMany(mine),
    UserModel.deleteMany({ _id: { $in: [admin._id, member._id] } }),
  ]);
});

describe("where a visitor came from", () => {
  it("names the well-known sites and apps", () => {
    expect(sourceFromDomain("l.instagram.com")).toBe("Instagram");
    expect(sourceFromDomain("lnkd.in")).toBe("LinkedIn");
    expect(sourceFromDomain("google.co.in")).toBe("Google");
    expect(sourceFromDomain("google.com")).toBe("Google");
    expect(sourceFromDomain("mail.google.com")).toBe("Email");
    expect(sourceFromDomain("t.co")).toBe("X (Twitter)");
    expect(sourceFromDomain("notgoogle.com")).toBe("notgoogle.com");
    expect(sourceFromDomain("notinstagram.com")).toBe("notinstagram.com");
    expect(sourceFromDomain(null)).toBe("Direct");
    expect(detectSource({ referrer: "android-app://com.linkedin.android/" })).toBe("LinkedIn");
  });

  it("trusts utm_source first, then the referrer, then the app's browser", () => {
    expect(detectSource({ utmSource: "ig", referrer: "https://www.google.com/" })).toBe("Instagram");
    expect(detectSource({ utmSource: "Diwali Poster" })).toBe("diwali poster");
    expect(detectSource({ referrer: "https://example.org/a?b=c" })).toBe("example.org");
    expect(detectSource({ userAgent: "Mozilla/5.0 (iPhone) Instagram 300.0" })).toBe("Instagram");
  });

  it("does not count our own pages or Google's sign-in page as a source", () => {
    expect(detectSource({ referrer: "https://cometurl.test/pricing", ownHosts: ["cometurl.test"] })).toBeNull();
    expect(detectSource({ referrer: "https://accounts.google.com/" })).toBeNull();
  });

  it("cleans campaign names", () => {
    expect(cleanTag("<b>$launch</b>")).toBe("blaunchb");
    expect(cleanTag("  ")).toBeNull();
    expect(cleanTag("a".repeat(100))).toHaveLength(60);
  });
});

describe("recording a visit", () => {
  it("saves the page, source and place, but no IP, user-agent or short code", async () => {
    await record(view("/pricing", { referrer: "https://l.instagram.com/?u=x", utmCampaign: "launch" }));
    await record(view("/my-secret-code?token=1"));
    const [visitor] = await myVisitor();
    expect(visitor).toMatchObject({ path: "/other", source: "Instagram", campaign: "launch", country: "IN", city: "New Delhi", device: "desktop", pages: 2, userId: null });
    const events = await SiteEventModel.find({ visitId: visitor.visitId }).sort({ at: 1 }).lean();
    expect(events.map((event) => event.path)).toEqual(["/pricing", "/other"]);
    const text = JSON.stringify([visitor, ...events]);
    expect(text).not.toContain(ip);
    expect(text).not.toContain("Mozilla");
    expect(text).not.toContain("secret");
  });

  it("keeps the admin page's name but hides one link's id", () => {
    expect(sitePath("/dashboard/admin")).toBe("/dashboard/admin");
    expect(sitePath("/dashboard/links/abc123")).toBe("/dashboard/links/[id]");
  });

  it("starts a new visit after 30 minutes away, and a beat can't revive the old one", async () => {
    const start = new Date(Date.now() - 2 * VISIT_GAP_MS);
    // Same India day for both, or the hash changes: use the same moment's hash.
    await record(view("/", { referrer: "https://www.linkedin.com/" }), null, start);
    const { makeVisitorHash } = await import("@/lib/enrich");
    const oldHash = makeVisitorHash({ ip, userAgent: CHROME, date: start });
    hashes.add(oldHash);
    const before = await SiteVisitorModel.findOne({ visitorHash: oldHash }).lean();
    expect(await record({ type: "beat", path: "/" })).toBe(false);
    await record(view("/"));
    const [after] = await myVisitor();
    expect(after.visitId).not.toBe(before.visitId);
    expect(after).toMatchObject({ source: "Direct", pages: 1 });
  });

  it("two tabs at the same moment are one visitor and one visit", async () => {
    await Promise.all([record(view("/")), record(view("/pricing")), record(view("/docs"))]);
    const visitors = await myVisitor();
    expect(visitors).toHaveLength(1);
    expect(visitors[0].pages).toBe(3);
    expect(await SiteEventModel.distinct("visitId", { visitorHash: visitors[0].visitorHash })).toHaveLength(1);
  });

  it("keeps the visit and its source when a guest logs in", async () => {
    await record(view("/", { utmSource: "linkedin" }));
    const [guest] = await myVisitor();
    await record(view("/dashboard", { referrer: "https://accounts.google.com/" }), member);
    const visitors = await myVisitor();
    expect(visitors).toHaveLength(1);
    expect(visitors[0]).toMatchObject({ visitId: guest.visitId, source: "LinkedIn", pages: 2 });
    expect(String(visitors[0].userId)).toBe(String(member._id));

    // …so the sign-up is counted for LinkedIn.
    const traffic = await getTraffic("7d");
    expect(traffic.sources.find((row) => row.name === "LinkedIn").signups).toBeGreaterThanOrEqual(1);
    // …and the whole journey can be opened.
    const journey = await getJourney(guest.visitId);
    expect(journey.name).toBe(member.email);
    expect(journey.steps.map((step) => step.path)).toEqual(expect.arrayContaining(["/", "/dashboard"]));
  });

  it("ignores bots", async () => {
    const body = view("/");
    await recordVisit(visitRequest(body, { userAgent: "Googlebot/2.1" }), null, body);
    expect(await SiteVisitorModel.countDocuments({ browser: "Googlebot" })).toBe(0);
  });
});

describe("POST /api/visit", () => {
  it("refuses anything that is not a visit", async () => {
    for (const body of [{}, { type: "view" }, { type: "action", path: "/", action: "drop_tables" }, view("x".repeat(501))]) {
      expect((await as(null, POST, visitRequest(body))).status).toBe(400);
    }
  });

  it("saves an action with an allowed detail only", async () => {
    await as(null, POST, visitRequest(view("/")));
    const res = await as(null, POST, visitRequest({ type: "action", path: "/", action: "url_shortened", params: { source: "home", secret: "x" } }));
    expect(await res.json()).toEqual({ known: true });
    const [visitor] = await myVisitor();
    const action = await SiteEventModel.findOne({ visitId: visitor.visitId, type: "action" }).lean();
    expect(action).toMatchObject({ action: "url_shortened", detail: "home" });
  });

  it("a beat from someone we don't know creates nothing", async () => {
    const res = await as(null, POST, visitRequest({ type: "beat", path: "/" }));
    expect(await res.json()).toEqual({ known: false });
    expect(await myVisitor()).toHaveLength(0);
  });
});

describe("the admin page's data", () => {
  it("is a 404 for guests and other users", async () => {
    for (const user of [null, member]) {
      expect((await as(user, LIVE, new Request("http://localhost:3000/api/admin/live"))).status).toBe(404);
      expect((await as(user, TRAFFIC, new Request("http://localhost:3000/api/admin/traffic"))).status).toBe(404);
    }
  });

  it("counts who is live now, without the team and without people who left", async () => {
    const before = await getLive();
    await record(view("/pricing"));
    await myVisitor();
    ip = `test-${randomUUID()}`;
    await record(view("/dashboard/admin"), admin);
    ip = `test-${randomUUID()}`;
    await record(view("/compare/bitly"), null, new Date(Date.now() - 5 * 60 * 1000));
    await myVisitor();

    const res = await as(admin, LIVE, new Request("http://localhost:3000/api/admin/live"));
    expect(res.headers.get("cache-control")).toBe("no-store");
    const { live } = await res.json();
    expect(live.count).toBe(before.count + 1);
    expect(live.visitors.find((visitor) => visitor.name === admin.email)).toMatchObject({ team: true, path: "/dashboard/admin" });
    expect(live.visitors.some((visitor) => visitor.path === "/compare/bitly")).toBe(false);
    expect(JSON.stringify(live)).not.toMatch(/visitorHash|ipHash|passwordHash/);
  });

  it("counts a page once when it was a guest and a member in the same minute", async () => {
    const page = { ...view("/dashboard"), tab: randomUUID() };
    const before = await getLive();
    await record(page, member, new Date(Date.now() - 1000));
    await record({ ...page, path: "/" }); // logged out
    expect(await myVisitor()).toHaveLength(2);
    const live = await getLive();
    expect(live.guests).toBe(before.guests + 1);
    expect(live.members).toBe(before.members);
  });

  it("counts two people with the same phone on the same Wi-Fi as two", async () => {
    const before = await getLive();
    await record({ ...view("/"), tab: randomUUID() });
    await record({ ...view("/pricing"), tab: randomUUID() });
    expect(await myVisitor()).toHaveLength(1);
    const live = await getLive();
    expect(live.count).toBe(before.count + 2);
    expect(live.lastHalfHour).toBeGreaterThanOrEqual(live.count);
  });

  it("counts a page once when its network changes", async () => {
    const page = { ...view("/"), tab: randomUUID() };
    const before = await getLive();
    await record(page, null, new Date(Date.now() - 1000));
    await myVisitor();
    ip = `test-${randomUUID()}`;
    await record(page);
    await myVisitor();
    expect((await getLive()).count).toBe(before.count + 1);
  });

  it("takes a page off the live list when it is left, and puts it back on the next beat", async () => {
    const tab = randomUUID();
    const before = await getLive();
    await as(null, POST, visitRequest({ ...view("/"), tab }));
    await myVisitor();
    expect((await getLive()).count).toBe(before.count + 1);
    await as(null, POST, visitRequest({ type: "leave", path: "/", tab }));
    expect((await getLive()).count).toBe(before.count);
    const res = await as(null, POST, visitRequest({ type: "beat", path: "/", tab }));
    expect(await res.json()).toEqual({ known: true });
    expect((await getLive()).count).toBe(before.count + 1);
  });

  it("shows the team next to the count, not in it", async () => {
    const before = await getLive();
    await record({ ...view("/dashboard/admin"), tab: randomUUID() }, admin);
    await myVisitor();
    const live = await getLive();
    expect(live.count).toBe(before.count);
    expect(live.team).toBeGreaterThanOrEqual(1);
  });

  it("adds up each range and refuses an unknown one", async () => {
    const url = (range) => new Request(`http://localhost:3000/api/admin/traffic?range=${range}`);
    for (const [range, slots] of [["today", 24], ["7d", 7], ["30d", 30]]) {
      const { traffic } = await (await as(admin, TRAFFIC, url(range))).json();
      expect(traffic.series).toHaveLength(slots);
      expect(traffic.series.reduce((sum, point) => sum + point.visits, 0)).toBe(traffic.visits);
      expect(traffic.visitors).toBeLessThanOrEqual(traffic.visits);
      expect(traffic.services.length).toBeGreaterThan(10);
    }
    expect((await as(admin, TRAFFIC, url("forever"))).status).toBe(400);
  });

  it("says when a visit is not saved any more", async () => {
    const res = await as(admin, LIVE, new Request("http://localhost:3000/api/admin/live?visit=nope"));
    expect(res.status).toBe(404);
  });
});
