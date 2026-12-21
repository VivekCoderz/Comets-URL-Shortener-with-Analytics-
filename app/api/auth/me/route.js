import { isAdmin } from "@/lib/admin";
import { getCurrentUser, publicUser } from "@/lib/auth";
import { getMonthlyClicks } from "@/lib/clicks";
import { apiError } from "@/lib/errors";
import { getDailyQuota } from "@/lib/quota";

// GET /api/auth/me  →  200 { user, quota, clicks }  or  401 when not logged in
// Pages call this to find out who is logged in.
// quota = { limit, used, remaining }: today's links (India day), shown as
// "37 of 50 left today" in the create form (CMT-44).
// clicks = { used, limit }: tracked clicks this month (India time), shown in
// the dashboard sidebar; null if Redis can't be read (lib/clicks.js).
// user.isAdmin: true only for the team (lib/admin.js); shows the Admin link.
export async function GET() {
  const user = await getCurrentUser(); // also connects to MongoDB
  if (!user) return apiError("UNAUTHORIZED", "Please log in", 401);
  const [quota, clicks] = await Promise.all([getDailyQuota(user), getMonthlyClicks(user)]);
  return Response.json({ user: { ...publicUser(user), isAdmin: isAdmin(user) }, quota, clicks });
}
