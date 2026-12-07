import { audit } from "@/lib/audit";
import { clearAuthCookie, getCurrentUser } from "@/lib/auth";
import { apiError } from "@/lib/errors";
import { UserModel } from "@/models/User";

// POST /api/auth/logout-all  →  200 { ok: true }  or  401 when not logged in
// "Log out of all devices". Every login token carries the user's
// sessionVersion (lib/auth.js); raising it by one makes every token made
// before now fail in getCurrentUser(), on every browser, including copies.
// API keys are not touched: they are managed on the API keys page.
export async function POST(request) {
  const user = await getCurrentUser(); // also connects to MongoDB
  if (!user) return apiError("UNAUTHORIZED", "Please log in", 401);

  // $inc in the database (not user.sessionVersion + 1 and save) so two
  // clicks at once still each raise it.
  await UserModel.updateOne({ _id: user._id }, { $inc: { sessionVersion: 1 } });
  await clearAuthCookie();
  await audit(user._id, "logout_all", {}, request);
  return Response.json({ ok: true });
}
