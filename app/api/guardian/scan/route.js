import { getCurrentUser } from "@/lib/auth";
import { apiError } from "@/lib/errors";
import { rescanLinks } from "@/lib/guardian";
import { fixedWindowLimit, tooManyResponse } from "@/lib/rateLimit";

// POST /api/guardian/scan → { scanned }
// Scores all of the user's links again. Only reads the URL text (no request to
// the destination). Once a minute per user is plenty.
export async function POST() {
  const user = await getCurrentUser();
  if (!user) return apiError("UNAUTHORIZED", "Please log in", 401);

  const limit = await fixedWindowLimit(`guardian-scan:${user._id}`, 1, 60);
  if (!limit.ok) return tooManyResponse(apiError, limit.retryAfter, "You just ran a scan. Try again in a minute.");

  return Response.json({ scanned: await rescanLinks(user._id) });
}
