import { listGuestLinks } from "@/lib/guestLinks";

// GET /api/links/guest  →  200 { links: [{ code, shortUrl, longUrl, totalClicks, createdAt }] }
// The last 5 links this browser made without logging in, for "Your recent
// links" on the home page. The guest cookie decides which links (lib/guestLinks.js);
// there is no parameter, so nobody can ask about someone else's link.
export async function GET() {
  return Response.json({ links: await listGuestLinks() }, { headers: { "Cache-Control": "private, no-store" } });
}
