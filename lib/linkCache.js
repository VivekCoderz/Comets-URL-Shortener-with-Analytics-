import { getRedis } from "@/lib/redis";

// Redis cache for the redirect (PRD FR-05, section 8.6).
// The redirect route (CMT-21, Aayush) reads and fills it; editing, disabling or
// deleting a link (CMT-20, Imran) clears it so the next click sees fresh data.
//
// Redis is only a cache; MongoDB is the source of truth (CMT-18, PRD FR-05).
// So the functions the redirect uses never throw when Redis is down or
// misconfigured: they log a warning and behave like a cache miss, and the
// redirect reads the link from MongoDB instead (a bit slower, but it works).

export const MISSING_LINK = "__none__";

const LINK_CACHE_TTL_SECONDS = 60 * 60 * 24; // 24 hours
const MISSING_LINK_CACHE_TTL_SECONDS = 60; // unknown codes are remembered for 60 s

function scopeOf(domain) {
  const host = domain ? String(domain).trim().toLowerCase().replace(/:\d+$/, "") : "";
  return host || null;
}

function cacheKey(code, domain = null) {
  const scope = scopeOf(domain);
  return scope ? `link:${scope}:${code}` : `link:${code}`;
}

function hitsKey(code, domain = null) {
  const scope = scopeOf(domain);
  return scope ? `link:hits:${scope}:${code}` : `link:hits:${code}`;
}

// Runs one Redis command. If Redis fails, logs a warning and returns
// `fallback` instead of throwing, so the redirect keeps working.
async function safely(what, command, fallback = null) {
  try {
    return await command(getRedis());
  } catch (error) {
    console.warn(`[redis] ${what} failed, using MongoDB instead: ${error?.message ?? error}`);
    return fallback;
  }
}

// The cached link, MISSING_LINK, or null (not cached, or Redis is down).
export async function getCachedLink(code, domain = null) {
  const key = cacheKey(code, domain);
  return safely(`get ${key}`, (redis) => redis.get(key));
}

// The only fields the redirect needs, and so the only ones we ever store in
// Redis (CMT-44). A password-protected link is cached as hasPassword: true,
// NEVER with its bcrypt hash: Redis is a separate service, and the hash must
// stay only in MongoDB. Copying field by field (instead of storing whatever
// object we're given) means a hash can't slip in by mistake later.
export function toCachedLink(link) {
  return {
    id: link.id,
    userId: link.userId ?? null,
    domain: link.domain ?? null,
    url: link.url,
    active: link.active,
    expiresAt: link.expiresAt ?? null,
    maxClicks: link.maxClicks ?? null,
    hasPassword: Boolean(link.hasPassword),
    // Flagged by Safe Browsing after it was created (PRD FR-13): show the warning page.
    unsafe: Boolean(link.unsafe),
    // Smart routing (lib/routing.js), or null when it is off.
    routing: link.routing ?? null,
  };
}

// If saving to the cache fails, the link is simply read from MongoDB next time.
export async function cacheRedirectLink(code, link, domain = null) {
  const key = cacheKey(code, domain);
  return safely(`set ${key}`, (redis) =>
    redis.set(key, toCachedLink(link), { ex: LINK_CACHE_TTL_SECONDS }),
  );
}

export async function cacheMissingLink(code, domain = null) {
  const key = cacheKey(code, domain);
  return safely(`set ${key}`, (redis) =>
    redis.set(key, MISSING_LINK, { ex: MISSING_LINK_CACHE_TTL_SECONDS }),
  );
}

// Click count for the max-clicks limit. Returns null when Redis is down: then
// we can't count, so the redirect lets the click through rather than block a
// working link.
export async function incrementLinkHits(code, domain = null) {
  const key = hitsKey(code, domain);
  return safely(`incr ${key}`, (redis) => redis.incr(key));
}

// Current click count without adding one (CMT-30): bots check the limit with
// this, so a link preview never uses up a click. null when Redis is down.
export async function getLinkHits(code, domain = null) {
  const key = hitsKey(code, domain);
  const hits = await safely(`get ${key}`, (redis) => redis.get(key));
  return hits === null ? null : Number(hits);
}

// Deletes the cached copy of the link with this short code (CMT-20).
// This one still throws: if an edit can't clear the cache, the edit should
// fail loudly instead of the old URL staying cached for 24 hours.
export async function deleteLinkCache(code, domain = null) {
  await getRedis().del(cacheKey(code, domain));
}
