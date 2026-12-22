import { z } from "zod";
import { isAdmin } from "@/lib/admin";
import { getTraffic, RANGES } from "@/lib/adminTraffic";
import { getCurrentUser } from "@/lib/auth";
import { apiError } from "@/lib/errors";

const rangeSchema = z.enum(Object.keys(RANGES)).default("today");

// GET /api/admin/traffic?range=today|7d|30d  →  200 { traffic }
// Visits, sources, countries and most used services. Admins only (404 otherwise).
export async function GET(request) {
  const user = await getCurrentUser(); // also connects to MongoDB
  if (!user || !isAdmin(user)) return apiError("NOT_FOUND", "Not found", 404);
  const range = rangeSchema.safeParse(new URL(request.url).searchParams.get("range") ?? undefined);
  if (!range.success) return apiError("VALIDATION_ERROR", "Pick today, 7d or 30d", 400);
  return Response.json({ traffic: await getTraffic(range.data) }, { headers: { "cache-control": "no-store" } });
}
