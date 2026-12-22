import { isAdmin } from "@/lib/admin";
import { getJourney, getLive } from "@/lib/adminTraffic";
import { getCurrentUser } from "@/lib/auth";
import { apiError } from "@/lib/errors";

// GET /api/admin/live              →  200 { live }     who is on the site now
// GET /api/admin/live?visit=<id>   →  200 { journey }  what that visitor did
// Admins only; everyone else gets the same 404 as a missing page.
export async function GET(request) {
  const user = await getCurrentUser(); // also connects to MongoDB
  if (!user || !isAdmin(user)) return apiError("NOT_FOUND", "Not found", 404);
  const headers = { "cache-control": "no-store" };

  const visit = new URL(request.url).searchParams.get("visit");
  if (visit === null) return Response.json({ live: await getLive() }, { headers });
  const journey = await getJourney(visit);
  if (!journey) return apiError("VISIT_NOT_FOUND", "This visit is no longer saved.", 404);
  return Response.json({ journey }, { headers });
}
