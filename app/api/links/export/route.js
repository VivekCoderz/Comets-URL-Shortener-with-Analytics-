import { getCurrentUser } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { apiError } from "@/lib/errors";
import { shortUrlFor } from "@/lib/links";
import { getHitsForLinks, getStatus } from "@/lib/linkStatus";
import { istDay } from "@/lib/time";
import { LinkModel } from "@/models/Link";

// GET /api/links/export  →  text/csv download of all MY links (logged-in only)
// One row per link that is not deleted, newest first:
//   short_url, destination, title, created, total_clicks, status
// Titles and destinations are typed by users, so toCsv() (lib/csv.js) escapes
// cells that a spreadsheet would run as a formula, like the analytics export.
export async function GET() {
  const user = await getCurrentUser(); // also connects to MongoDB
  if (!user) return apiError("UNAUTHORIZED", "Please log in", 401);

  // Always filter by userId: only the user's own links. lean() = plain
  // objects, enough for reading and lighter than full documents.
  const links = await LinkModel.find({ userId: user._id, isDeleted: false })
    .select("code domain longUrl title createdAt totalClicks isActive expiresAt maxClicks")
    .sort({ createdAt: -1, _id: -1 })
    .lean();

  // Same status as the badge in the links table (lib/linkStatus.js).
  const hits = await getHitsForLinks(links);
  const now = new Date();

  const rows = [["short_url", "destination", "title", "created", "total_clicks", "status"]];
  for (const link of links) {
    rows.push([
      shortUrlFor(link.code, link.domain),
      link.longUrl,
      link.title ?? "",
      new Date(link.createdAt).toISOString(),
      link.totalClicks ?? 0,
      getStatus(link, hits.get(link.code) ?? 0, now),
    ]);
  }

  return new Response(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="comets-links-${istDay(now)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
