import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { bestWeekday, buildInsights, findSpikes, forecastNext7, hourLabel, linearTrend, peakHour, weekOverWeek } from "@/lib/insights";

// Smart insights (lib/insights.js): pure maths on real counts, plus the route.

const cookieJar = new Map();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name) => (cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined),
  }),
  headers: async () => new Headers(),
}));

// n days ending 2026-11-30, with clicks from `fn(index)`.
function days(n, fn) {
  const end = Date.UTC(2026, 10, 30);
  return Array.from({ length: n }, (_, i) => ({
    day: new Date(end - (n - 1 - i) * 86_400_000).toISOString().slice(0, 10),
    clicks: fn(i),
  }));
}

describe("weekOverWeek", () => {
  it("compares the last 7 days with the 7 before", () => {
    expect(weekOverWeek(days(14, (i) => (i < 7 ? 10 : 15)))).toEqual({ current: 105, previous: 70, changePct: 50 });
  });
  it("gives no percentage when last week had no clicks", () => {
    expect(weekOverWeek(days(14, (i) => (i < 7 ? 0 : 3))).changePct).toBeNull();
  });
});

describe("forecastNext7", () => {
  it("fits a straight line exactly", () => {
    expect(linearTrend([1, 3, 5, 7])).toEqual({ slope: 2, intercept: 1 });
  });

  it("continues a steady trend, with no spread when the data is a perfect line", () => {
    const result = forecastNext7(days(28, (i) => i + 1)); // 1, 2 … 28
    expect(result.next7).toBe(29 + 30 + 31 + 32 + 33 + 34 + 35);
    expect(result.low).toBe(result.next7);
    expect(result.perDaySlope).toBe(1);
  });

  it("never predicts below zero and refuses thin data", () => {
    expect(forecastNext7(days(28, (i) => Math.max(0, 28 - i * 2))).next7).toBeGreaterThanOrEqual(0);
    expect(forecastNext7(days(10, () => 5))).toBeNull();
    expect(forecastNext7(days(28, (i) => (i === 3 ? 9 : 0)))).toBeNull();
  });
});

describe("findSpikes", () => {
  it("finds a day far above normal", () => {
    const series = days(28, (i) => (i === 20 ? 60 : 4 + (i % 3)));
    expect(findSpikes(series)).toEqual([{ day: series[20].day, clicks: 60, usual: expect.any(Number) }]);
  });
  it("ignores small numbers", () => {
    expect(findSpikes(days(28, (i) => (i === 5 ? 3 : 0)))).toEqual([]);
  });
});

describe("peak hour and weekday", () => {
  it("picks the busiest hour", () => {
    const hours = Array(24).fill(1);
    hours[19] = 27; // 23 other hours × 1 + 27 = 50 clicks
    expect(peakHour(hours)).toEqual({ hour: 19, clicks: 27, share: 54 });
    expect(peakHour(Array(24).fill(0))).toBeNull();
    expect(hourLabel(23)).toBe("23:00–00:00");
  });
  it("uses averages per weekday", () => {
    // 2026-11-30 is a Monday.
    expect(bestWeekday(days(14, (i) => (i === 13 || i === 6 ? 20 : 1)))).toEqual({ weekday: "Monday", average: 20 });
  });
});

describe("buildInsights", () => {
  it("writes cards only for what the data supports", () => {
    expect(buildInsights({ daily: days(56, () => 0), hours: Array(24).fill(0) }).cards).toEqual([]);

    const hours = Array(24).fill(0);
    hours[18] = 10;
    const result = buildInsights({
      daily: days(56, (i) => 5 + i),
      hours,
      movers: [{ code: "fest", current: 40, previous: 10 }],
    });
    expect(result.cards.map((card) => card.id)).toEqual(["trend", "forecast", "peak", "mover"]);
    expect(result.cards[2].title).toContain("18:00–19:00");
  });
});

describe("GET /api/analytics/insights", () => {
  const tag = randomUUID().slice(0, 8);
  let user, connectDB, UserModel, DailyStatModel, GET, createToken, AUTH_COOKIE;

  beforeAll(async () => {
    ({ connectDB } = await import("@/lib/db"));
    ({ createToken, AUTH_COOKIE } = await import("@/lib/auth"));
    ({ UserModel } = await import("@/models/User"));
    ({ DailyStatModel } = await import("@/models/DailyStat"));
    ({ GET } = await import("@/app/api/analytics/insights/route"));
    await connectDB();
    user = await UserModel.create({ email: `ins-${tag}@comets-test.dev`, name: "I", passwordHash: "x" });
  });

  afterAll(async () => {
    await DailyStatModel.deleteMany({ userId: user._id });
    await UserModel.deleteOne({ _id: user._id });
  });

  it("needs a login, then reads only the user's own stats", async () => {
    cookieJar.clear();
    expect((await GET()).status).toBe(401);

    const { lastIstDays } = await import("@/lib/stats");
    const recent = lastIstDays(14);
    const { Types } = await import("mongoose");
    const linkId = new Types.ObjectId();
    await DailyStatModel.insertMany(recent.map((day, i) => ({ linkId, userId: user._id, day, clicks: i < 7 ? 2 : 4 })));

    cookieJar.set(AUTH_COOKIE, await createToken(user._id));
    const body = await (await GET()).json();
    expect(body.week).toEqual({ current: 28, previous: 14, changePct: 100 });
    expect(body.hours).toHaveLength(24);
    expect(body.cards[0].title).toBe("Clicks up 100% this week");
  });
});
