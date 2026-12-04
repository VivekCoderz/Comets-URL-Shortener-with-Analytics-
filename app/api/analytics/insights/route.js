import { getCurrentUser } from "@/lib/auth";
import { apiError } from "@/lib/errors";
import { userInsights } from "@/lib/insightsData";

// GET /api/analytics/insights → { week, forecast, spikes, peakHour, bestWeekday, cards, hours }
// Smart insights for the dashboard, computed from the user's own real clicks
// (lib/insights.js explains each number).
export async function GET() {
  const user = await getCurrentUser(); // also connects to MongoDB
  if (!user) return apiError("UNAUTHORIZED", "Please log in", 401);
  return Response.json(await userInsights(user._id));
}
