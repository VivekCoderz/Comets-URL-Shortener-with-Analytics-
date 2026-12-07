import { audit } from "@/lib/audit";
import { clearAuthCookie, getCurrentUser } from "@/lib/auth";

// POST /api/auth/logout  →  200 { ok: true }
// Deletes the cookie on this browser only. A copy of the token elsewhere
// keeps working until it expires: use /api/auth/logout-all for that.
export async function POST(request) {
  // Who is logging out, only for the activity log. Logging out without a
  // valid cookie is still fine (nothing to record).
  const user = await getCurrentUser();
  await clearAuthCookie();
  if (user) await audit(user._id, "logout", {}, request);
  return Response.json({ ok: true });
}
