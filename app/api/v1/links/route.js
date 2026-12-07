import { requireApiKey, withApiHeaders } from "@/lib/apiKey";
import { readJson } from "@/lib/errors";
import { createLink, listLinks } from "@/lib/linkService";
import { clientIp } from "@/lib/rateLimit";

// Public API (PRD FR-12, board task CMT-49). Same rules as the dashboard
// (lib/linkService.js); only the login is different: an API key in
// `Authorization: Bearer sk_…` instead of the cookie. Full docs: /docs.

// POST /api/v1/links  { longUrl, alias?, title?, expiresAt?, maxClicks?, password? }
// Scope links:write. Counts toward the owner's daily link limit.
export async function POST(request) {
  const auth = await requireApiKey(request, "links:write");
  if (auth.error) return auth.error;

  const body = await readJson(request);
  const res = await createLink({ body, user: auth.user, apiKey: auth.apiKey, ip: clientIp(request), request });
  return withApiHeaders(res, auth.headers);
}

// GET /api/v1/links?page=1&limit=20&search=fest   Scope links:read.
export async function GET(request) {
  const auth = await requireApiKey(request, "links:read");
  if (auth.error) return auth.error;

  const res = await listLinks(auth.user, Object.fromEntries(new URL(request.url).searchParams));
  return withApiHeaders(res, auth.headers);
}
