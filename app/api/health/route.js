import { connection } from "next/server";
import { connectDB } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { getRedis } from "@/lib/redis";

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

// Is the Google Safe Browsing key set? Without it every new link is saved as
// "unchecked" (lib/safeBrowsing.js), so the live site must always have one.
// Only true/false goes out, never the key. It does not change `status`: the
// app still works without the key, it just can't block unsafe links.
function safeBrowsingConfigured() {
  try {
    return Boolean(getEnv().GOOGLE_SAFE_BROWSING_API_KEY);
  } catch {
    return false; // env problems are reported by the MongoDB/Redis checks
  }
}

// GET /api/health → is the app able to reach MongoDB and Redis, and is the
// Safe Browsing key set?
export async function GET() {
  // Cache Components is on in this project, so Next.js would try to
  // prerender this route at build time. connection() tells Next.js:
  // "run this only when a real request comes in".
  await connection();

  const [mongodb, redis] = await Promise.all([
    check("mongodb", async () => {
      const db = await connectDB();
      await db.connection.db?.admin().ping();
    }),
    check("redis", () => getRedis().ping()),
  ]);

  const ok = mongodb.ok && redis.ok;
  const safeBrowsing = { ok: safeBrowsingConfigured() };

  return Response.json(
    { status: ok ? "ok" : "error", mongodb, redis, safeBrowsing, time: new Date().toISOString() },
    { status: ok ? 200 : 503 },
  );
}
