import { connection } from "next/server";
import { connectDB } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { getRedis } from "@/lib/redis";
import { lastGoogleCallFailed } from "@/lib/safeBrowsing";

// Runs one check, measures how long it took and never throws.
// This route is public, so the answer is only { ok, ms }: a raw error message
// can name hosts, env vars or driver details. Those go to the server log only.
async function check(name, fn) {
  const start = Date.now();
  try {
    await fn();
    return { ok: true, ms: Date.now() - start };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`[health] ${name} check failed: ${message}`);
    return { ok: false, ms: Date.now() - start };
  }
}

// Can the link safety check (Google Web Risk) work? false when the key is not
// set, or when the last call to Google failed (wrong key, billing off, Google
// down…), as lib/safeBrowsing.js remembers it. Either way new links are saved
// as "unchecked" and unsafe links are not blocked, so the live site must show
// true. Only true/false goes out, never the key. It does not change `status`:
// the app still works, it just can't block unsafe links.
async function safeBrowsingOk() {
  try {
    if (!getEnv().GOOGLE_WEB_RISK_API_KEY) return false;
  } catch {
    return false; // env problems are reported by the MongoDB/Redis checks
  }
  try {
    return !(await lastGoogleCallFailed());
  } catch {
    // Redis is down (the redis check reports that). The safety check itself
    // still runs without Redis, and nothing says the key is wrong.
    return true;
  }
}

// GET /api/health → is the app able to reach MongoDB and Redis, and can the
// link safety check work?
export async function GET() {
  // Cache Components is on in this project, so Next.js would try to
  // prerender this route at build time. connection() tells Next.js:
  // "run this only when a real request comes in".
  await connection();

  const [mongodb, redis, safeBrowsing] = await Promise.all([
    check("mongodb", async () => {
      const db = await connectDB();
      await db.connection.db?.admin().ping();
    }),
    check("redis", () => getRedis().ping()),
    safeBrowsingOk().then((ok) => ({ ok })),
  ]);

  const ok = mongodb.ok && redis.ok;

  return Response.json(
    { status: ok ? "ok" : "error", mongodb, redis, safeBrowsing, time: new Date().toISOString() },
    { status: ok ? 200 : 503 },
  );
}
