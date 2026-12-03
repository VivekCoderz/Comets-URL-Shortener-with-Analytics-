import { getCurrentUser } from "@/lib/auth";
import { apiError, readJson } from "@/lib/errors";
import { createLink, listLinks } from "@/lib/linkService";
import { clientIp } from "@/lib/rateLimit";

// Dashboard link routes (login cookie). The rules themselves live in
// lib/linkService.js, shared with the public API (/api/v1/links).

// GET /api/links?page=1&limit=20&search=fest  →  200 { links, page, limit, total }
// Lists the logged-in user's own links, newest first (board task CMT-11).
export async function GET(request) {
  // getCurrentUser() also connects to MongoDB. Guests (no cookie) get null.
  const user = await getCurrentUser();
  if (!user) return apiError("UNAUTHORIZED", "Please log in", 401);
  return listLinks(user, Object.fromEntries(new URL(request.url).searchParams));
}

// POST /api/links  { longUrl, alias?, title?, password?, forceNew?, expiresAt?, maxClicks? }
// Works for guests (no cookie) and for logged-in users (board tasks CMT-12, CMT-15).
// All answers are listed above createLink() in lib/linkService.js.
export async function POST(request) {
  const body = await readJson(request);
  const user = await getCurrentUser(); // null = guest
  return createLink({ body, user, ip: clientIp(request) });
}
