import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Organising links on My links (search, status / tag filters, sort, tags,
// pause / resume) and the custom analytics ranges (from–to, day / week /
// month grouping, CSV export of the chosen range).
// Real MongoDB and Redis from .env.local, a fake cookie jar for the login,
// and a random tag in every code / email so parallel test runs don't clash.

const cookieJar = new Map();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name) => (cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined),
    set: (name, value) => cookieJar.set(name, value),
    delete: (name) => cookieJar.delete(name),
  }),
  headers: async () => new Headers(),
}));

// Outside a real request, connection() and after() don't work. The click
// event is not pushed, so these tests never touch the real clicks queue.
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal()),
  connection: async () => {},
  after: () => {},
}));

const { connectDB } = await import("@/lib/db");
const { getRedis } = await import("@/lib/redis");
const { createToken, AUTH_COOKIE } = await import("@/lib/auth");
const { escapeRegex } = await import("@/lib/linkService");
const { groupDaily, analyticsDays } = await import("@/lib/stats");
const { istDay, istDaysBetween, weekStart, isCalendarDay, dayCount } = await import("@/lib/time");
const { analyticsQuerySchema, tagsSchema } = await import("@/lib/validators");
const { UserModel } = await import("@/models/User");
const { LinkModel } = await import("@/models/Link");
const { DailyStatModel } = await import("@/models/DailyStat");
const { GET: LIST } = await import("@/app/api/links/route");
const { PATCH } = await import("@/app/api/links/[id]/route");
const { GET: ANALYTICS } = await import("@/app/api/links/[id]/analytics/route");
const { GET: EXPORT } = await import("@/app/api/links/[id]/analytics/export/route");
const { GET: OVERVIEW } = await import("@/app/api/analytics/overview/route");
const { GET: REDIRECT } = await import("@/app/[code]/route");

const tag = randomUUID().slice(0, 8);
let owner, stranger;
const codes = [];

async function makeUser(name, extra = {}) {
  return UserModel.create({
    email: `organize-${name}-${tag}@comets-test.dev`,
    name,
    passwordHash: "not-used-in-these-tests",
    ...extra,
  });
}

async function makeLink(user, extra = {}) {
  const code = `o${tag}${codes.length}`;
  codes.push(code);
  return LinkModel.create({
    userId: user._id,
    code,
    longUrl: `https://example.com/organize/${code}`,
    createdVia: "dashboard",
    safetyStatus: "safe",
    ...extra,
  });
}

async function loginAs(user) {
  cookieJar.set(AUTH_COOKIE, await createToken(user._id));
}

const ctx = (id) => ({ params: Promise.resolve({ id: String(id) }) });

async function list(query = "") {
  const res = await LIST(new Request(`http://localhost:3000/api/links?limit=100&${query}`));
  return { res, body: await res.json() };
}

async function patch(id, body) {
  const res = await PATCH(
    new Request(`http://localhost:3000/api/links/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    ctx(id),
  );
  return { res, body: await res.json() };
}

function open(code) {
  // A browser user agent: bots get a bare status code instead of a redirect (SEO).
  const headers = { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0" };
  return REDIRECT(new Request(`http://localhost:3000/${code}`, { headers }), { params: Promise.resolve({ code }) });
}

beforeAll(async () => {
  await connectDB();
  owner = await makeUser("owner", { plan: "pro" }); // Pro: CSV export
  stranger = await makeUser("stranger", { plan: "pro" });
});

beforeEach(() => cookieJar.clear());

afterAll(async () => {
  const ids = [owner?._id, stranger?._id];
  await DailyStatModel.deleteMany({ userId: { $in: ids } });
  await LinkModel.deleteMany({ userId: { $in: ids } });
  await UserModel.deleteMany({ _id: { $in: ids } });
  const keys = codes.flatMap((code) => [`link:${code}`, `link:hits:${code}`]);
  if (keys.length > 0) await getRedis().del(...keys);
});

// ---- My links: search, filters, sort -------------------------------------------

describe("GET /api/links search, filters and sort", () => {
  let active, paused, expiredDate, expiredClicks, unsafe, dotted, other;

  beforeAll(async () => {
    // createdAt is set by hand so the sort order is known.
    const at = (minutes) => new Date(Date.UTC(2026, 10, 1, 10, minutes));
    active = await makeLink(owner, { title: "Geeta fest", tags: ["fest", "ads"], totalClicks: 7, createdAt: at(1) });
    paused = await makeLink(owner, { isActive: false, tags: ["fest"], totalClicks: 2, createdAt: at(2) });
    expiredDate = await makeLink(owner, { expiresAt: new Date(Date.now() - 60_000), totalClicks: 1, createdAt: at(3) });
    expiredClicks = await makeLink(owner, { maxClicks: 5, totalClicks: 5, createdAt: at(4) });
    unsafe = await makeLink(owner, { safetyStatus: "unsafe", isActive: false, totalClicks: 30, createdAt: at(5) });
    dotted = await makeLink(owner, { longUrl: `https://example.com/a.b/${tag}`, maxClicks: 100, totalClicks: 4, createdAt: at(6) });
    // Same tag on someone else's link: must never show up.
    other = await makeLink(stranger, { tags: ["fest"], title: "Geeta fest" });
  });

  it("escapes regex characters in the search text", async () => {
    expect(escapeRegex("a.b(c)*")).toBe("a\\.b\\(c\\)\\*");
    await loginAs(owner);
    // "a.b" must match "a.b" literally, not "a" + any character + "b".
    const { body } = await list(`search=${encodeURIComponent("a.b/" + tag)}`);
    expect(body.links.map((l) => l.id)).toEqual([String(dotted._id)]);
    // A broken pattern like "(" is plain text, not a 500.
    const { res } = await list("search=(");
    expect(res.status).toBe(200);
  });

  it("searches title and code, only in the user's own links", async () => {
    await loginAs(owner);
    const { body } = await list("search=geeta");
    expect(body.links.map((l) => l.id)).toEqual([String(active._id)]);
    expect(body.links.map((l) => l.id)).not.toContain(String(other._id));
  });

  it("filters by status: what a visitor would see", async () => {
    await loginAs(owner);
    const ids = async (status) => (await list(`status=${status}`)).body.links.map((l) => l.id).sort();

    expect(await ids("active")).toEqual([String(active._id), String(dotted._id)].sort());
    expect(await ids("paused")).toEqual([String(paused._id)]);
    expect(await ids("expired")).toEqual([String(expiredDate._id), String(expiredClicks._id)].sort());
    // Unsafe wins over paused, like in the redirect.
    expect(await ids("unsafe")).toEqual([String(unsafe._id)]);
  });

  it("filters by tag and lists the user's tags", async () => {
    await loginAs(owner);
    const { body } = await list("tag=fest");
    expect(body.links.map((l) => l.id).sort()).toEqual([String(active._id), String(paused._id)].sort());
    expect(body.total).toBe(2);
    expect(body.userTags).toEqual(["ads", "fest"]);
    expect(body.links.find((l) => l.id === String(active._id)).tags).toEqual(["fest", "ads"]);

    // Filters combine: tag fest AND status paused.
    const both = await list("tag=fest&status=paused");
    expect(both.body.links.map((l) => l.id)).toEqual([String(paused._id)]);
  });

  it("sorts newest (default), oldest and by most clicks", async () => {
    await loginAs(owner);
    const order = async (sort) => (await list(sort ? `sort=${sort}` : "")).body.links.map((l) => l.id);
    const byAge = [active, paused, expiredDate, expiredClicks, unsafe, dotted].map((l) => String(l._id));

    expect(await order()).toEqual([...byAge].reverse());
    expect(await order("oldest")).toEqual(byAge);
    expect(await order("clicks")).toEqual(
      [unsafe, active, expiredClicks, dotted, paused, expiredDate].map((l) => String(l._id)),
    );
  });

  it("keeps the old answer shape and paginates", async () => {
    await loginAs(owner);
    const res = await LIST(new Request("http://localhost:3000/api/links?limit=2&page=2&sort=oldest"));
    const body = await res.json();
    expect(body).toMatchObject({ page: 2, limit: 2, total: 6 });
    expect(body.links.map((l) => l.id)).toEqual([String(expiredDate._id), String(expiredClicks._id)]);
  });

  it("refuses unknown status, sort and badly written tags", async () => {
    await loginAs(owner);
    for (const query of ["status=deleted", "sort=random", "tag=bad%20tag", `tag=${"a".repeat(31)}`]) {
      const { res, body } = await list(query);
      expect(res.status).toBe(400);
      expect(body.error.code).toBe("VALIDATION_ERROR");
    }
  });

  it("gives 401 to a guest", async () => {
    const { res } = await list();
    expect(res.status).toBe(401);
  });
});

// ---- Tags ----------------------------------------------------------------------

describe("tags", () => {
  it("lower-cases, trims and de-duplicates tags", () => {
    expect(tagsSchema.parse(["Fest", " fest ", "ads-2026"])).toEqual(["fest", "ads-2026"]);
    // 11 different tags is too many, but 11 entries that are 10 tags is fine.
    const ten = Array.from({ length: 10 }, (_, i) => `t${i}`);
    expect(tagsSchema.safeParse([...ten, "t10"]).success).toBe(false);
    expect(tagsSchema.safeParse([...ten, "T0"]).success).toBe(true);
    for (const bad of [[""], ["has space"], ["under_score"], ["a".repeat(31)], "fest", [5]]) {
      expect(tagsSchema.safeParse(bad).success).toBe(false);
    }
  });

  it("PATCH saves tags, [] removes them, and bad tags are refused", async () => {
    const link = await makeLink(owner);
    await loginAs(owner);

    const saved = await patch(link._id, { tags: ["Fest", "fest", "ads"] });
    expect(saved.res.status).toBe(200);
    expect(saved.body.link.tags).toEqual(["fest", "ads"]);
    expect((await LinkModel.findById(link._id).lean()).tags).toEqual(["fest", "ads"]);

    const bad = await patch(link._id, { tags: ["no spaces please"] });
    expect(bad.res.status).toBe(400);
    expect(bad.body.error.code).toBe("VALIDATION_ERROR");

    const cleared = await patch(link._id, { tags: [] });
    expect(cleared.body.link.tags).toEqual([]);
  });

  it("links saved before tags existed read as no tags", async () => {
    const link = await makeLink(owner);
    // Remove the field completely, like an old document.
    await LinkModel.collection.updateOne({ _id: link._id }, { $unset: { tags: "" } });
    await loginAs(owner);
    const { body } = await list(`search=${link.code}`);
    expect(body.links[0].tags).toEqual([]);
  });

  it("someone else's link can't be tagged (404)", async () => {
    const link = await makeLink(owner);
    await loginAs(stranger);
    const { res } = await patch(link._id, { tags: ["mine"] });
    expect(res.status).toBe(404);
    expect((await LinkModel.findById(link._id).lean()).tags).toEqual([]);
  });
});

// ---- Pause / resume -----------------------------------------------------------

describe("pause and resume", () => {
  it("pausing clears the redirect cache, so the next visit gets the expired page", async () => {
    const link = await makeLink(owner);
    vi.spyOn(console, "info").mockImplementation(() => {});

    // First visit fills the Redis cache.
    const first = await open(link.code);
    expect(first.headers.get("location")).toBe(link.longUrl);
    expect(await getRedis().get(`link:${link.code}`)).not.toBeNull();

    await loginAs(owner);
    const paused = await patch(link._id, { isActive: false });
    expect(paused.body.link.isActive).toBe(false);
    expect(await getRedis().get(`link:${link.code}`)).toBeNull();

    const whilePaused = await open(link.code);
    expect(whilePaused.status).toBe(302);
    expect(new URL(whilePaused.headers.get("location")).pathname).toBe("/expired");
    // The paused state was cached too, and is cleared again on resume.
    expect((await getRedis().get(`link:${link.code}`)).active).toBe(false);

    await patch(link._id, { isActive: true });
    const resumed = await open(link.code);
    expect(resumed.headers.get("location")).toBe(link.longUrl);
    vi.restoreAllMocks();
  });
});

// ---- Analytics ranges -----------------------------------------------------------

describe("custom range rules", () => {
  const parse = (query) => analyticsQuerySchema.safeParse(query);

  it("accepts presets, a valid from–to and defaults to day grouping", () => {
    expect(parse({}).data).toEqual({ group: "day" });
    expect(parse({ range: "30", group: "week" }).success).toBe(true);
    expect(parse({ from: "2026-01-01", to: "2026-01-01" }).success).toBe(true);
    // 365 days, both ends included, is the most.
    expect(parse({ from: "2026-01-01", to: "2026-12-31" }).success).toBe(true);
  });

  it("refuses bad ranges", () => {
    expect(parse({ from: "2026-02-10", to: "2026-02-09" }).error.issues[0].message).toMatch(/on or before/);
    expect(parse({ from: "2025-12-31", to: "2026-12-31" }).error.issues[0].message).toMatch(/365/);
    expect(parse({ from: "2026-02-30", to: "2026-03-01" }).success).toBe(false); // not a real day
    expect(parse({ from: "2026-2-1", to: "2026-03-01" }).success).toBe(false);
    expect(parse({ from: "2026-02-01" }).success).toBe(false); // to is missing
    expect(parse({ range: "14" }).success).toBe(false);
    expect(parse({ group: "year" }).success).toBe(false);
  });

  it("does the day maths on Indian calendar days", () => {
    expect(isCalendarDay("2028-02-29")).toBe(true);
    expect(isCalendarDay("2026-02-29")).toBe(false);
    expect(dayCount("2026-01-01", "2026-12-31")).toBe(365);
    expect(istDaysBetween("2026-02-27", "2026-03-02")).toEqual(["2026-02-27", "2026-02-28", "2026-03-01", "2026-03-02"]);
    expect(analyticsDays({ from: "2026-11-30", to: "2026-12-01" })).toEqual(["2026-11-30", "2026-12-01"]);
    expect(analyticsDays({}, 7, new Date("2026-11-11T20:00:00Z"))).toHaveLength(7);
    expect(analyticsDays({}, 7, new Date("2026-11-11T20:00:00Z")).at(-1)).toBe("2026-11-12"); // IST
  });
});

describe("week and month grouping", () => {
  // 2026-11-25 is a Wednesday, 2026-11-30 a Monday, 2026-12-06 a Sunday.
  const daily = istDaysBetween("2026-11-25", "2026-12-08").map((day, i) => ({ day, clicks: i + 1 }));

  it("weeks start on Monday", () => {
    expect(weekStart("2026-11-30")).toBe("2026-11-30"); // Monday
    expect(weekStart("2026-12-06")).toBe("2026-11-30"); // Sunday
    expect(weekStart("2026-12-01")).toBe("2026-11-30"); // Tuesday, across a month
    expect(weekStart("2027-01-01")).toBe("2026-12-28"); // across a year
  });

  it("adds up clicks per week, cut to the chosen range", () => {
    expect(groupDaily(daily, "week")).toEqual([
      { start: "2026-11-25", end: "2026-11-29", clicks: 1 + 2 + 3 + 4 + 5 }, // Wed–Sun
      { start: "2026-11-30", end: "2026-12-06", clicks: 6 + 7 + 8 + 9 + 10 + 11 + 12 },
      { start: "2026-12-07", end: "2026-12-08", clicks: 13 + 14 },
    ]);
  });

  it("adds up clicks per month and keeps days as they are", () => {
    expect(groupDaily(daily, "month")).toEqual([
      { start: "2026-11-25", end: "2026-11-30", clicks: 1 + 2 + 3 + 4 + 5 + 6 },
      { start: "2026-12-01", end: "2026-12-08", clicks: 7 + 8 + 9 + 10 + 11 + 12 + 13 + 14 },
    ]);
    const days = groupDaily(daily, "day");
    expect(days).toHaveLength(14);
    expect(days[0]).toEqual({ start: "2026-11-25", end: "2026-11-25", clicks: 1 });
    // Total clicks never change with the grouping.
    const sum = (series) => series.reduce((total, point) => total + point.clicks, 0);
    expect(sum(groupDaily(daily, "week"))).toBe(sum(days));
  });
});

describe("analytics routes with a custom range", () => {
  let link;

  beforeAll(async () => {
    link = await makeLink(owner);
    const row = (day, clicks) => ({ linkId: link._id, userId: owner._id, day, clicks, uniqueClicks: 1, byCountry: { IN: clicks } });
    await DailyStatModel.create([row("2026-10-31", 100), row("2026-11-02", 3), row("2026-11-09", 4), row("2026-11-10", 5)]);
  });

  const analytics = (id, query) => ANALYTICS(new Request(`http://localhost:3000/api/links/${id}/analytics?${query}`), ctx(id));
  const exportCsv = (id, query) => EXPORT(new Request(`http://localhost:3000/api/links/${id}/analytics/export?${query}`), ctx(id));

  it("link analytics: only the chosen days, grouped by week", async () => {
    await loginAs(owner);
    const res = await analytics(link._id, "from=2026-11-01&to=2026-11-10&group=week");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ range: 10, from: "2026-11-01", to: "2026-11-10", group: "week" });
    expect(body.totals.clicks).toBe(12); // 31 Oct is outside the range
    expect(body.daily).toHaveLength(10);
    expect(body.series).toEqual([
      { start: "2026-11-01", end: "2026-11-01", clicks: 0 }, // Sunday: end of the week of 26 Oct
      { start: "2026-11-02", end: "2026-11-08", clicks: 3 },
      { start: "2026-11-09", end: "2026-11-10", clicks: 9 },
    ]);
  });

  it("link analytics: presets still work and bad ranges are a 400", async () => {
    await loginAs(owner);
    const preset = await (await analytics(link._id, "range=7")).json();
    expect(preset.range).toBe(7);
    expect(preset.to).toBe(istDay());
    expect(preset.group).toBe("day");

    const bad = await analytics(link._id, "from=2026-11-10&to=2026-11-01");
    expect(bad.status).toBe(400);
    expect((await bad.json()).error.code).toBe("VALIDATION_ERROR");
  });

  it("CSV export has exactly the chosen days", async () => {
    await loginAs(owner);
    const res = await exportCsv(link._id, "from=2026-11-01&to=2026-11-03");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-disposition")).toContain(`comets-${link.code}-2026-11-01-to-2026-11-03.csv`);
    const text = await res.text();
    expect(text).toContain("2026-11-01,0,0,0,0");
    expect(text).toContain("2026-11-02,3,1,0,0");
    expect(text).toContain("2026-11-03,0,0,0,0");
    expect(text).not.toContain("2026-10-31");
    expect(text).not.toContain("2026-11-09");
    expect(text).toContain("country,IN,3"); // breakdowns follow the range too

    // The preset buttons keep their old file name.
    const preset = await exportCsv(link._id, "range=30");
    expect(preset.headers.get("content-disposition")).toContain(`comets-${link.code}-30d.csv`);

    expect((await exportCsv(link._id, "from=2025-01-01&to=2026-11-03")).status).toBe(400);
  });

  it("overview: custom range and month grouping across all links", async () => {
    await loginAs(owner);
    const res = await OVERVIEW(new Request("http://localhost:3000/api/analytics/overview?from=2026-10-01&to=2026-11-30&group=month"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ range: 61, from: "2026-10-01", to: "2026-11-30", group: "month" });
    expect(body.series).toEqual([
      { start: "2026-10-01", end: "2026-10-31", clicks: 100 },
      { start: "2026-11-01", end: "2026-11-30", clicks: 12 },
    ]);
    expect(body.topLinks[0]).toMatchObject({ id: String(link._id), rangeClicks: 112 });
    expect(typeof body.totals.clicksToday).toBe("number");

    const bad = await OVERVIEW(new Request("http://localhost:3000/api/analytics/overview?from=2026-10-01"));
    expect(bad.status).toBe(400);
  });

  it("someone else's link is a 404 for analytics and export", async () => {
    await loginAs(stranger);
    expect((await analytics(link._id, "from=2026-11-01&to=2026-11-10")).status).toBe(404);
    expect((await exportCsv(link._id, "from=2026-11-01&to=2026-11-10")).status).toBe(404);
    // And the stranger's overview does not include the owner's clicks.
    const overview = await (await OVERVIEW(new Request("http://localhost:3000/api/analytics/overview?from=2026-10-01&to=2026-11-30"))).json();
    expect(overview.totals.clicks).toBe(0);
  });
});
