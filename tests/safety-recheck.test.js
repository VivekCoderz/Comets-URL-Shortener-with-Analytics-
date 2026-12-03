import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Re-check job for Safe Browsing (PRD FR-13, rule 7.12): unchecked links get
// checked later; a link flagged later is disabled and its cache is cleared.
// Real MongoDB and Redis; Google is replaced by a fake `check` function.

const { connectDB } = await import("@/lib/db");
const { getRedis } = await import("@/lib/redis");
const { LinkModel } = await import("@/models/Link");
const { recheckLinks, RECHECK_AFTER_DAYS } = await import("@/lib/safetyRecheck");

const tag = randomUUID().slice(0, 8);
const BAD = `https://bad-${tag}.example/`;
let pending, flagged, oldSafe, freshSafe;

beforeAll(async () => {
  await connectDB();
  const old = new Date(Date.now() - (RECHECK_AFTER_DAYS + 1) * 24 * 60 * 60 * 1000);
  [pending, flagged, oldSafe, freshSafe] = await LinkModel.create([
    { code: `rc1-${tag}`, longUrl: `https://good-${tag}.example/`, createdVia: "guest" },
    { code: `rc2-${tag}`, longUrl: BAD, createdVia: "guest" },
    { code: `rc3-${tag}`, longUrl: BAD, createdVia: "guest", safetyStatus: "safe", safetyCheckedAt: old },
    { code: `rc4-${tag}`, longUrl: BAD, createdVia: "guest", safetyStatus: "safe", safetyCheckedAt: new Date() },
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
    await recheckLinks({ limit: 1000, check });

    const byCode = async (link) => LinkModel.findById(link._id).lean();
    expect((await byCode(pending)).safetyStatus).toBe("safe");

    const nowFlagged = await byCode(flagged);
    expect(nowFlagged.safetyStatus).toBe("unsafe");
    expect(nowFlagged.isActive).toBe(false);
    expect(await getRedis().get(`link:${flagged.code}`)).toBeNull();

    expect((await byCode(oldSafe)).safetyStatus).toBe("unsafe");
    // Checked recently: left alone until it is RECHECK_AFTER_DAYS old.
    expect((await byCode(freshSafe)).safetyStatus).toBe("safe");
  });

  it("leaves a link unchecked when Google still can't answer", async () => {
    const link = await LinkModel.create({ code: `rc5-${tag}`, longUrl: "https://x.example/", createdVia: "guest" });
    await recheckLinks({ limit: 1000, check: async () => "unchecked" });
    expect((await LinkModel.findById(link._id).lean()).safetyStatus).toBe("unchecked");
  });
});
