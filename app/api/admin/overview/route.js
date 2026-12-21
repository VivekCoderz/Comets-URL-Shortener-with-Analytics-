import { getAdminOverview, isAdmin } from "@/lib/admin";
import { getCurrentUser } from "@/lib/auth";
import { apiError } from "@/lib/errors";

// GET /api/admin/overview  →  200 { overview }   (the admin page, /dashboard/admin)
// Only for admins (lib/admin.js: an email in ADMIN_EMAILS, signed in with
// Google). Everyone else gets the same 404 as a page that doesn't exist, so
// the route doesn't tell anyone that an admin area is here.
export async function GET() {
  const user = await getCurrentUser(); // also connects to MongoDB
  if (!user || !isAdmin(user)) return apiError("NOT_FOUND", "Not found", 404);
  const overview = await getAdminOverview(new Date());
  return Response.json({ overview }, { headers: { "cache-control": "no-store" } });
}
