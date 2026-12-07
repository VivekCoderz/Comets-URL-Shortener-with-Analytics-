import { after, connection, NextResponse } from "next/server";
import { buildClickEvent } from "@/lib/clickEvent";
import { pushClickEvent } from "@/lib/clicks";
import { connectDB } from "@/lib/db";
import { isBotUserAgent } from "@/lib/enrich";
import {
  cacheMissingLink,
  cacheRedirectLink,
  getCachedLink,
  getLinkHits,
  incrementLinkHits,
  MISSING_LINK,
} from "@/lib/linkCache";
import { compactRouting, notLiveYet, pickDestination, visitorFrom } from "@/lib/routing";
import { LinkModel } from "@/models/Link";
import { z } from "zod";

const codeSchema = z.string().min(1);

// ---- Real status codes for bots (SEO) ---------------------------------------
// People who open a dead link are redirected (302) to a friendly page:
// /link-not-found, /expired, /unsafe or /link-scheduled. Those pages answer
// 200 (except /link-not-found), so a search engine following the redirect
// would think the short link still works. Bots (search engines, link
// previews, curl; see isBotUserAgent in lib/enrich.js) therefore get the
// real HTTP status straight away, with a tiny "noindex" page:
//   404 Not Found  unknown or deleted code, or not live yet
//   410 Gone       expired, click limit used up, or turned off by its owner
//   403 Forbidden  blocked as unsafe (we refuse to send anyone there)
function isBot(request) {
  return isBotUserAgent(request.headers.get("user-agent"));
}

function botStatusPage(status, title) {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>${title} · CometURL</title></head><body><h1>${title}</h1><p><a href="/">Go to CometURL</a></p></body></html>`;
  return new Response(html, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "x-robots-tag": "noindex" },
  });
}

// Unknown or deleted code: show the "Link not found" page (CMT-19).
// That page calls notFound(), so the browser gets the 404 page and a 404 status.
function linkNotFound(request) {
  if (isBot(request)) return botStatusPage(404, "Link not found");
  return NextResponse.redirect(new URL("/link-not-found", request.url), 302);
}

function unsafeResponse(request) {
  if (isBot(request)) return botStatusPage(403, "Unsafe link blocked");
  return NextResponse.redirect(new URL("/unsafe", request.url), 302);
}

function notLiveYetResponse(request) {
  if (isBot(request)) return botStatusPage(404, "This link isn't live yet");
  return NextResponse.redirect(new URL("/link-scheduled", request.url), 302);
}

function expiredResponse(request) {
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

  if (isBot(request)) return botStatusPage(410, "Link expired");
  return NextResponse.redirect(new URL("/expired", request.url), 302);
}

// One log line per redirect (CMT-18), e.g.
//   [redirect] path=/geeta-fest status=302 ms=14 cache=hit
// so slow redirects and the cache hit rate show up in the Vercel logs.
export async function GET(request, { params }) {
  const start = performance.now();
  const result = { cache: "miss" }; // redirect() sets "hit" when Redis had the link
  const response = await redirect(request, params, result);

  const ms = Math.round(performance.now() - start);
  const path = new URL(request.url).pathname;
  console.info(`[redirect] path=${path} status=${response.status} ms=${ms} cache=${result.cache}`);
  return response;
}

async function redirect(request, params, result) {
  await connection();

  const { code: rawCode } = await params;
  const parsedCode = codeSchema.safeParse(rawCode);
  if (!parsedCode.success) return linkNotFound(request);

  const code = parsedCode.data.toLowerCase();
  // null when the link isn't cached OR Redis is down (lib/linkCache.js logs a
  // warning then); both cases read the link from MongoDB below.
  let link = await getCachedLink(code);

  if (link !== null && link !== undefined) {
    result.cache = "hit";
    if (link === MISSING_LINK) return linkNotFound(request);
  } else {
    await connectDB();
    const document = await LinkModel.findOne({ code, isDeleted: false }).select(
      "+passwordHash",
    );

    if (!document) {
      await cacheMissingLink(code);
      return linkNotFound(request);
    }

    link = {
      id: String(document._id),
      userId: document.userId ? String(document.userId) : null,
      url: document.longUrl,
      active: document.isActive,
      expiresAt: document.expiresAt?.toISOString() ?? null,
      maxClicks: document.maxClicks,
      hasPassword: Boolean(document.passwordHash),
      unsafe: document.safetyStatus === "unsafe",
      routing: compactRouting(document.routing),
    };
    await cacheRedirectLink(code, link);
  }

  // Flagged by Safe Browsing after it was made (PRD FR-13): warn, never redirect.
  if (link.unsafe) return unsafeResponse(request);

  // Disabled by the owner: always the expired page.
  if (!link.active) return expiredResponse(request);

  // Smart routing: before the start time, or once expired, a fallback URL
  // (if the owner set one) replaces the "not live yet" / "expired" page.
  const fallback = link.routing?.fallbackUrl;
  if (notLiveYet(link)) {
    return fallback ? NextResponse.redirect(fallback, 302) : notLiveYetResponse(request);
  }
  if (link.expiresAt && Date.parse(link.expiresAt) <= Date.now()) {
    return fallback ? NextResponse.redirect(fallback, 302) : expiredResponse(request);
  }

  // Click limit (PRD FR-08, CMT-30). INCR is atomic: if 20 people click at the
  // same moment, Redis still hands out 1, 2, … 20 one by one, so exactly
  // maxClicks of them get through, never more.
  // Bots (link previews, crawlers) must not use up the limit, so they only
  // READ the count. They are still blocked once the limit is reached:
  // anyone can fake a bot user-agent, so it must not be a way around the limit.
  // hits is null when Redis is down: then we can't count, so nobody is blocked.
  if (link.maxClicks !== null && link.maxClicks !== undefined) {
    if (isBot(request)) {
      const hits = await getLinkHits(code);
      if (hits !== null && hits >= link.maxClicks) return fallback ? NextResponse.redirect(fallback, 302) : expiredResponse(request);
    } else {
      const hits = await incrementLinkHits(code);
      if (hits !== null && hits > link.maxClicks) return fallback ? NextResponse.redirect(fallback, 302) : expiredResponse(request);
    }
  }

  if (link.hasPassword) {
    return NextResponse.redirect(new URL(`/p/${code}`, request.url), 302);
  }

  // Rules → A/B variant → main URL (lib/routing.js).
  const destination = pickDestination(link, visitorFrom(request));
  const clickedAt = new Date();
  const event = buildClickEvent(request, { ...link, code }, { clickedAt, variant: destination.variant });
  after(() => pushClickEvent(event));

  return NextResponse.redirect(destination.url, 302);
}
