import { connection } from "next/server";
import { connectDB } from "@/lib/db";
import { getRedis } from "@/lib/redis";
import { LinkModel } from "@/models/Link";

// GET /api/stats/public → { links, clicks }: the live counters on the home page.
// Only totals, nothing about any user or link. Cached in Redis for 5 minutes
// so a busy home page doesn't run the aggregation on every visit.
const CACHE_KEY = "stats:public";
const CACHE_SECONDS = 300;

export async function GET() {
  await connection();
  const redis = getRedis();

  let stats = await redis.get(CACHE_KEY).catch(() => null);
  if (!stats) {
    await connectDB();
    const [links, sum] = await Promise.all([
      LinkModel.estimatedDocumentCount(),
      LinkModel.aggregate([
        { $group: { _id: null, clicks: { $sum: "$totalClicks" } } },
      ]),
    ]);
    stats = { links, clicks: sum[0]?.clicks ?? 0 };
    await redis.set(CACHE_KEY, stats, { ex: CACHE_SECONDS }).catch(() => {});
  }

  return Response.json(stats, {
    headers: {
      "Cache-Control": `public, s-maxage=${CACHE_SECONDS}, stale-while-revalidate=600`,
    },
  });
}
