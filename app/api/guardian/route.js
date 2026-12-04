import { getCurrentUser } from "@/lib/auth";
import { apiError } from "@/lib/errors";
import { guardianOverview } from "@/lib/guardian";

// GET /api/guardian → { summary, risky, reports }
// Link Guardian overview for the logged-in user's own links only.
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return apiError("UNAUTHORIZED", "Please log in", 401);
  return Response.json(await guardianOverview(user._id));
}
