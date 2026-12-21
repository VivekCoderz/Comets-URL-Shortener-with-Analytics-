import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// Re-check job for the Web Risk safety check (PRD FR-13, rule 7.12): unchecked
// links get checked later; a link flagged later is disabled and its cache is
// cleared. "Safe" links are re-checked only if clicked in the last 30 days and
// while the month is under the Google call cap.
// Real MongoDB and Redis; Google is replaced by a fake `check` function and the
// monthly call count by a fake `callsThisMonth`.

const { connectDB } = await import("@/lib/db");
const { getRedis } = await import("@/lib/redis");
const { LinkModel } = await import("@/models/Link");
const { recheckLinks, RECHECK_AFTER_DAYS, RECHECK_CLICKED_WITHIN_DAYS, RECHECK_MONTHLY_CAP } = await import(
  "@/lib/safetyRecheck"
);

const DAY_MS = 24 * 60 * 60 * 1000;
const tag = randomUUID().slice(0, 8);
const BAD = `https://bad-${tag}.example/`;
const daysAgo = (days) => new Date(Date.now() - days * DAY_MS);
const underCap = async () => 0; // this month's Google calls, for the tests that don't test the cap
let pending, flagged, oldSafe, freshSafe, oldNotClicked, oldClickedLongAgo;

beforeAll(async () => {
  await connectDB();
  const old = daysAgo(RECHECK_AFTER_DAYS + 1);
  [pending, flagged, oldSafe, freshSafe, oldNotClicked, oldClickedLongAgo] = await LinkModel.create([
    { code: `rc1-${tag}`, longUrl: `https://good-${tag}.example/`, createdVia: "guest" },
    { code: `rc2-${tag}`, longUrl: BAD, createdVia: "guest" },
    { code: `rc3-${tag}`, longUrl: BAD, createdVia: "guest", safetyStatus: "safe", safetyCheckedAt: old, lastClickedAt: daysAgo(1) },
    { code: `rc4-${tag}`, longUrl: BAD, createdVia: "guest", safetyStatus: "safe", safetyCheckedAt: new Date(), lastClickedAt: daysAgo(1) },
    { code: `rc6-${tag}`, longUrl: BAD, createdVia: "guest", safetyStatus: "safe", safetyCheckedAt: old },
    {
      code: `rc7-${tag}`,
      longUrl: BAD,
      createdVia: "guest",
      safetyStatus: "safe",
      safetyCheckedAt: old,
      lastClickedAt: daysAgo(RECHECK_CLICKED_WITHIN_DAYS + 1),
    },
  ]);
  await getRedis().set(`link:${flagged.code}`, { id: "x", url: BAD, active: true });
});

afterAll(async () => {
  await LinkModel.deleteMany({ code: { $regex: `-${tag}$` } });
  await getRedis().del(`link:${flagged.code}`);
});

describe("recheckLinks", () => {
  it("checks unchecked and old safe links, disables the unsafe ones", async () => {
    const ours = new Set([pending, flagged, oldSafe, freshSafe].map((link) => link.longUrl));
    // Other tests' links may be in the shared database: treat them as "unchecked" (no change).
    const check = async (url) => (!ours.has(url) ? "unchecked" : url === BAD ? "unsafe" : "safe");
    await recheckLinks({ limit: 1000, check, callsThisMonth: underCap });

    const byCode = async (link) => LinkModel.findById(link._id).lean();
    expect((await byCode(pending)).safetyStatus).toBe("safe");

    const nowFlagged = await byCode(flagged);
    expect(nowFlagged.safetyStatus).toBe("unsafe");
    expect(nowFlagged.isActive).toBe(false);
    expect(await getRedis().get(`link:${flagged.code}`)).toBeNull();

    expect((await byCode(oldSafe)).safetyStatus).toBe("unsafe");
    // Checked recently: left alone until it is RECHECK_AFTER_DAYS old.
    expect((await byCode(freshSafe)).safetyStatus).toBe("safe");

    // Old but nobody clicked it in the last 30 days (or ever): not re-checked,
    // so Google is not paid for it. Still "safe" with the old check date.
    for (const idle of [oldNotClicked, oldClickedLongAgo]) {
      const saved = await byCode(idle);
      expect(saved.safetyStatus).toBe("safe");
      expect(saved.isActive).toBe(true);
      expect(saved.safetyCheckedAt).toEqual(idle.safetyCheckedAt);
    }
  });

  it("leaves a link unchecked when Google still can't answer", async () => {
    const link = await LinkModel.create({ code: `rc5-${tag}`, longUrl: "https://x.example/", createdVia: "guest" });
    await recheckLinks({ limit: 1000, check: async () => "unchecked", callsThisMonth: underCap });
    expect((await LinkModel.findById(link._id).lean()).safetyStatus).toBe("unchecked");
  });
});

describe("recheckLinks: monthly Google call cap", () => {
  // One "unchecked" link and one old, recently clicked "safe" link, both bad.
  async function makePair(n) {
    return LinkModel.create([
      { code: `rc${n}a-${tag}`, longUrl: `https://cap${n}-${tag}.example/u`, createdVia: "guest" },
      {
        code: `rc${n}b-${tag}`,
        longUrl: `https://cap${n}-${tag}.example/s`,
        createdVia: "guest",
        safetyStatus: "safe",
        safetyCheckedAt: daysAgo(RECHECK_AFTER_DAYS + 1),
        lastClickedAt: daysAgo(1),
      },
    ]);
  }
  const checkOnly = (links) => {
    const ours = new Set(links.map((link) => link.longUrl));
    return async (url) => (ours.has(url) ? "unsafe" : "unchecked");
  };
  const load = (link) => LinkModel.findById(link._id).lean();

  it("at the cap: unchecked links are still checked, safe links wait", async () => {
    const [unchecked, safe] = await makePair(8);
    const result = await recheckLinks({
      limit: 1000,
      check: checkOnly([unchecked, safe]),
      callsThisMonth: async () => RECHECK_MONTHLY_CAP,
    });
    expect(result.capReached).toBe(true);
    expect((await load(unchecked)).safetyStatus).toBe("unsafe");
    expect((await load(safe)).safetyStatus).toBe("safe"); // not re-checked this month
  });

  it("can't read the count from Redis: safe links wait too", async () => {
    const [unchecked, safe] = await makePair(9);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      await recheckLinks({
        limit: 1000,
        check: checkOnly([unchecked, safe]),
        callsThisMonth: async () => {
          throw new Error("Redis down");
        },
      });
    } finally {
      warn.mockRestore();
    }
    expect((await load(unchecked)).safetyStatus).toBe("unsafe");
    expect((await load(safe)).safetyStatus).toBe("safe");
  });

  it("under the cap: safe links are re-checked", async () => {
    const [unchecked, safe] = await makePair(10);
    const result = await recheckLinks({
      limit: 1000,
      check: checkOnly([unchecked, safe]),
      callsThisMonth: async () => RECHECK_MONTHLY_CAP - 1000,
    });
    expect(result.capReached).toBeUndefined();
    expect((await load(unchecked)).safetyStatus).toBe("unsafe");
    expect((await load(safe)).safetyStatus).toBe("unsafe");
  });
});
