import { NextResponse } from "next/server";
import { getLinkHits, incrementLinkHits } from "@/lib/linkCache";

// Click limit (PRD FR-08, CMT-30), shared by the redirect (app/[code]/route.js)
// and the password unlock (app/api/r/[code]/unlock/route.js), so both count
// clicks with the same Redis key (link:hits:{code}) and the same rules.
//
// Redis down: the hit count is null, we can't count, so nobody is blocked.

function hasLimit(maxClicks) {
  return maxClicks !== null && maxClicks !== undefined;
}

// READ only: is the limit already used up? Does not use up a click.
// Used for bots, and for password links before the password is entered.
export async function clickLimitReached(code, maxClicks, domain = null) {
  if (!hasLimit(maxClicks)) return false;
  const hits = await getLinkHits(code, domain);
  return hits !== null && hits >= maxClicks;
}

// Uses up ONE click. INCR is atomic: if 20 people click at the same moment,
// Redis still hands out 1, 2, … 20 one by one, so exactly maxClicks of them
// get through, never more. Returns true when this click is allowed.
export async function takeClick(code, maxClicks, domain = null) {
  if (!hasLimit(maxClicks)) return true;
  const hits = await incrementLinkHits(code, domain);
  return hits === null || hits <= maxClicks;
}

// "This link has expired": 410 JSON for API callers, else the /expired page.
export function expiredResponse(request) {
  const acceptsJson = request.headers
    .get("accept")
    ?.split(",")
    .some((mediaType) => mediaType.split(";")[0].trim().toLowerCase() === "application/json");

  if (acceptsJson) {
    return NextResponse.json(
      { error: { code: "LINK_EXPIRED", message: "This link has expired." } },
      { status: 410 },
    );
  }

  return NextResponse.redirect(new URL("/expired", request.url), 302);
}
