import { randomUUID } from "node:crypto";
import { isAdmin } from "@/lib/admin";
import { cleanPath } from "@/lib/analytics";
import { clientIp } from "@/lib/clientIp";
import { isBotUserAgent, makeVisitorHash, parseUserAgent } from "@/lib/enrich";
import { getEnv } from "@/lib/env";
import { cleanTag, detectSource, DIRECT } from "@/lib/trafficSource";
import { SiteEventModel } from "@/models/SiteEvent";
import { SiteVisitorModel } from "@/models/SiteVisitor";

// Records visits to our own website for the admin page (who is live, where
// they came from, what they do). Team decision, 22 Dec 2026.
//
//   components/SiteTracker.jsx ──POST /api/visit──► here
//     "view"    a page was opened        → SiteVisitor updated + SiteEvent saved
//     "action"  a QR downloaded, etc.    → SiteEvent saved
//     "beat"    page still open (20 s)   → only SiteVisitor.lastSeenAt and tabs
//     "leave"   page closed or hidden    → the page is taken out of SiteVisitor.tabs
//
// Privacy (keep /privacy in step): nothing is stored in the visitor's browser,
// no raw IP is saved, page addresses are cleaned (no "?" part, no short codes),
// and bots are ignored.

// Someone counts as live if their page was open and visible this recently.
// Must be longer than the tracker's 20 s, so one lost request doesn't matter.
export const LIVE_SECONDS = 60;
// Away longer than this and the next page starts a new visit.
export const VISIT_GAP_MS = 30 * 60 * 1000;

// Pages one visitorHash can have open at once (a whole college can share one).
const MAX_TABS = 200;

// MongoDB expression: SiteVisitor.tabs with this page added or refreshed, and
// pages that stopped answering removed. {} for a browser that sends no number.
function withTab(tab, now) {
  if (!tab) return {};
  const others = {
    $filter: {
      input: { $ifNull: ["$tabs", []] },
      as: "tab",
      cond: { $and: [{ $ne: ["$$tab.id", tab] }, { $gte: ["$$tab.at", new Date(now.getTime() - LIVE_SECONDS * 1000)] }] },
    },
  };
  return { tabs: { $slice: [{ $concatArrays: [others, [{ id: tab, at: now }]] }, -MAX_TABS] } };
}

// The page address we save. cleanPath() turns private addresses (short links,
// unknown pages) into "/other"; the admin page is ours, so it can keep its name.
export function sitePath(pathname) {
  return pathname === "/dashboard/admin" ? pathname : cleanPath(pathname);
}

function ownHosts(request) {
  const hosts = [request.headers.get("host"), new URL(getEnv().NEXT_PUBLIC_BASE_URL).host];
  return hosts.filter(Boolean).map((host) => host.split(":")[0].replace(/^www\./, ""));
}

function decodeCity(value) {
  if (!value) return null;
  try {
    return decodeURIComponent(value).slice(0, 80);
  } catch {
    return null;
  }
}

// Saves one message from the tracker. `user` = the logged-in user or null.
// Call connectDB() first. Returns false when we don't know this visitor (their
// visit ended while the page was asleep), so the page sends a new "view".
export async function recordVisit(request, user, message, now = new Date()) {
  const userAgent = request.headers.get("user-agent") ?? "";
  if (isBotUserAgent(userAgent)) return true;

  if (message.type === "leave") {
    // By page, not by visitor: after a logout or a change of network the page
    // was saved under another key.
    if (message.tab) await SiteVisitorModel.updateMany({ "tabs.id": message.tab }, { $pull: { tabs: { id: message.tab } } });
    return true;
  }

  const visitorHash = makeVisitorHash({ ip: clientIp(request), userAgent, date: now });
  const guestKey = `${visitorHash}:guest`;
  const key = user ? `${visitorHash}:${user._id}` : guestKey;
  const path = sitePath(message.path);
  const cutoff = new Date(now.getTime() - VISIT_GAP_MS);
  const current = { key, lastSeenAt: { $gte: cutoff } };

  if (message.type === "beat") {
    const { matchedCount } = await SiteVisitorModel.updateOne(
      current,
      [{ $set: { lastSeenAt: now, path: { $literal: path }, ...withTab(message.tab, now) } }],
      { updatePipeline: true },
    );
    return matchedCount > 0;
  }

  if (message.type === "action") {
    const visitor = await SiteVisitorModel.findOneAndUpdate(current, { $set: { lastSeenAt: now } }).lean();
    if (!visitor) return false;
    await saveEvent(visitor, { type: "action", path, action: message.action, detail: message.detail, at: now });
    return true;
  }

  // A page view. Someone who just logged in keeps the visit (and the source)
  // they had as a guest; otherwise every sign-up would look "Direct".
  let guest = null;
  if (user && !(await SiteVisitorModel.exists(current))) {
    guest = await SiteVisitorModel.findOneAndDelete({ key: guestKey, lastSeenAt: { $gte: cutoff } }).lean();
  }

  const source = detectSource({
    referrer: message.referrer,
    utmSource: message.utmSource,
    userAgent,
    ownHosts: ownHosts(request),
  });
  const visitor = await updateVisitor(key, cutoff, guest, {
    visitorHash,
    userId: user?._id ?? null,
    team: isAdmin(user),
    path,
    country: request.headers.get("x-vercel-ip-country") || "Unknown",
    city: decodeCity(request.headers.get("x-vercel-ip-city")),
    ...parseUserAgent(userAgent),
    lastSeenAt: now,
  }, { source, campaign: cleanTag(message.utmCampaign) }, message.tab);
  await saveEvent(visitor, { type: "view", path, at: now });
  return true;
}

// Creates or updates the visitor in ONE database step, so two tabs opening at
// the same moment can't start two visits. "Is the visit still going?" is
// decided inside MongoDB, from the lastSeenAt that is stored there.
async function updateVisitor(key, cutoff, guest, fields, { source, campaign }, tab) {
  const going = { $gte: ["$lastSeenAt", cutoff] };
  // $literal: a text that starts with "$" must stay a text, not a field name.
  const keepOr = (field, value) => ({ $cond: [going, `$${field}`, { $literal: value }] });
  const literals = Object.fromEntries(Object.entries(fields).map(([name, value]) => [name, { $literal: value }]));

  const update = [
    {
      $set: {
        ...literals,
        visitId: keepOr("visitId", guest?.visitId ?? randomUUID()),
        startedAt: keepOr("startedAt", guest?.startedAt ?? fields.lastSeenAt),
        pages: { $add: [keepOr("pages", guest?.pages ?? 0), 1] },
        // Coming in again from Instagram during a visit counts as Instagram.
        source: source ? { $literal: source } : keepOr("source", guest?.source ?? DIRECT),
        campaign: source ? { $literal: campaign } : keepOr("campaign", guest?.campaign ?? null),
        ...withTab(tab, fields.lastSeenAt),
      },
    },
  ];
  const save = () =>
    SiteVisitorModel.findOneAndUpdate({ key }, update, {
      upsert: true,
      returnDocument: "after",
      updatePipeline: true,
    }).lean();
  try {
    return await save();
  } catch (error) {
    if (error?.code !== 11000) throw error; // 11000 = the other tab created it first
    return save();
  }
}

function saveEvent(visitor, event) {
  const { visitId, visitorHash, userId, team, source, campaign, country, city, device, browser, os } = visitor;
  return SiteEventModel.create({
    visitId, visitorHash, userId, team, source, campaign, country, city, device, browser, os,
    ...event,
  });
}
