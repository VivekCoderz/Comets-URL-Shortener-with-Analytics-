import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// GET /api/stats/public: the live counters on the home page.
// Only totals, and cached in Redis so the home page can't hammer MongoDB.

// connection() only works inside a real request; outside Next.js it is a no-op.
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal()),
  connection: async () => {},
}));

const { connectDB } = await import("@/lib/db");
const { getRedis } = await import("@/lib/redis");
const { GET } = await import("@/app/api/stats/public/route");

beforeAll(async () => {
  await connectDB();
  await getRedis().del("stats:public");
});

afterAll(async () => {
  await getRedis().del("stats:public");
});

describe("GET /api/stats/public", () => {
  it("returns only the two totals, with a public cache header", async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Object.keys(body).sort()).toEqual(["clicks", "links"]);
    expect(Number.isInteger(body.links)).toBe(true);
    expect(Number.isInteger(body.clicks)).toBe(true);
    expect(res.headers.get("cache-control")).toContain("s-maxage=300");
  });

  it("serves the cached numbers on the next call", async () => {
    await getRedis().set("stats:public", { links: 123, clicks: 456 }, { ex: 60 });
    const body = await (await GET()).json();
    expect(body).toEqual({ links: 123, clicks: 456 });
  });
});
