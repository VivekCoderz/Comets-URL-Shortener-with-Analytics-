import { decodeReferrer } from "@/lib/stats";
import { LIVE_SECONDS } from "@/lib/siteVisits";
import { istDay, istDayStart, istDaysBetween } from "@/lib/time";
import { DIRECT, sourceFromDomain } from "@/lib/trafficSource";
import { ApiKeyModel } from "@/models/ApiKey";
import { AuditLogModel } from "@/models/AuditLog";
import { ClickModel } from "@/models/Click";
import { DailyStatModel } from "@/models/DailyStat";
import { DomainModel } from "@/models/Domain";
import { LinkModel } from "@/models/Link";
import { SiteEventModel } from "@/models/SiteEvent";
import { SiteVisitorModel } from "@/models/SiteVisitor";
import { UserModel } from "@/models/User";

// Reads the visits saved by lib/siteVisits.js for the admin page:
//   getLive()     who is on the site now + what just happened  (GET /api/admin/live)
//   getJourney()  every step of one visitor                    (GET /api/admin/live?visit=…)
//   getTraffic()  totals, sources, countries, services         (GET /api/admin/traffic)
// Call connectDB() first. The team's own visits are shown as live but never
// counted in the totals.

const DAY_MS = 24 * 60 * 60 * 1000;
export const RANGES = { today: 1, "7d": 7, "30d": 30 }; // days, today included
const MAX_LIVE = 200;
const FEED_SIZE = 50;
const JOURNEY_SIZE = 100;
const TOP = 10;

// A guest has no name, so we show the start of the daily hash. The same person
// gets another name tomorrow.
const guestName = (visitorHash) => `Guest ${visitorHash.slice(0, 4).toUpperCase()}`;
const place = ({ country, city }) => ({ country: country ?? "Unknown", city: city ?? null });

// ---- Live ------------------------------------------------------------------------

export async function getLive(now = new Date()) {
  const since = new Date(now.getTime() - LIVE_SECONDS * 1000);
  const [seen, feed, lastHalfHour] = await Promise.all([
    SiteVisitorModel.find({ lastSeenAt: { $gte: since } })
      .sort({ startedAt: -1 })
      .limit(MAX_LIVE)
      .populate("userId", "email name plan")
      .lean(),
    getFeed(),
    SiteEventModel.distinct("visitorHash", { at: { $gte: new Date(now.getTime() - 30 * 60 * 1000) }, team: false }),
  ]);

  // An open page belongs to the visitor who sent it last: after a login or a
  // change from Wi-Fi to mobile data the same page is saved under two visitors.
  const pages = new Map(); // page number → { at, key }
  for (const { key, tabs } of seen) {
    for (const { id, at } of tabs ?? []) {
      if (at >= since && !(pages.get(id)?.at > at)) pages.set(id, { at, key });
    }
  }
  const openPages = new Map(); // visitor key → pages open now
  for (const { key } of pages.values()) openPages.set(key, (openPages.get(key) ?? 0) + 1);

  // No `tabs` at all: a browser that sends no page number, counted as one.
  const visitors = seen
    .map((visitor) => ({ ...visitor, open: visitor.tabs ? (openPages.get(visitor.key) ?? 0) : 1 }))
    .filter((visitor) => visitor.open > 0);

  // A logged-in person with two devices is one person. Guests have no name, so
  // each page in front of someone is one person.
  const members = new Set();
  const team = new Set();
  let guests = 0;
  for (const visitor of visitors) {
    if (visitor.team) team.add(String(visitor.userId?._id ?? visitor.key));
    else if (visitor.userId) members.add(String(visitor.userId._id));
    else guests += visitor.open;
  }
  const count = members.size + guests;

  return {
    generatedAt: now.toISOString(),
    count,
    members: members.size,
    guests,
    team: team.size, // on the site too, but not in `count`
    // Counted by visitorHash, so never show less than the people here now.
    lastHalfHour: Math.max(lastHalfHour.length, count),
    visitors: visitors.map((visitor) => ({
      visitId: visitor.visitId,
      name: visitor.userId?.email ?? guestName(visitor.visitorHash),
      plan: visitor.userId?.plan ?? null,
      member: Boolean(visitor.userId),
      team: visitor.team,
      path: visitor.path,
      source: visitor.source,
      campaign: visitor.campaign,
      ...place(visitor),
      device: visitor.device,
      browser: visitor.browser,
      os: visitor.os,
      pages: visitor.pages,
      open: visitor.open,
      startedAt: visitor.startedAt,
    })),
    feed,
  };
}

const eventEntry = (event) => ({
  id: String(event._id),
  kind: event.type, // "view" or "action"
  at: event.at,
  who: event.userId?.email ?? guestName(event.visitorHash),
  team: event.team,
  path: event.path,
  action: event.action ?? null,
  detail: event.detail ?? null,
  source: event.source,
  ...place(event),
});
const auditEntry = (entry) => ({
  id: String(entry._id),
  kind: "account",
  at: entry.createdAt,
  who: entry.userId?.email ?? "(deleted account)",
  action: entry.action,
  details: entry.details ?? {},
});

const newestFirst = (a, b) => b.at - a.at;

// A logged-in user's new link is already in the activity log, so the page's own
// "url_shortened" is only useful for guests.
const NOT_LOGGED_TWICE = { $or: [{ action: { $ne: "url_shortened" } }, { userId: null }] };

// The newest things that happened anywhere: pages, actions, account activity
// and clicks on short links. Clicks arrive up to a minute late (they wait in
// the Redis queue, lib/clicks.js).
async function getFeed() {
  const [events, audits, clicks] = await Promise.all([
    SiteEventModel.find(NOT_LOGGED_TWICE).sort({ at: -1 }).limit(FEED_SIZE).populate("userId", "email").lean(),
    AuditLogModel.find().sort({ createdAt: -1 }).limit(FEED_SIZE).populate("userId", "email").lean(),
    ClickModel.find({ isBot: false, isRefresh: false })
      .sort({ clickedAt: -1 })
      .limit(FEED_SIZE)
      .select("linkId clickedAt country city device referrer source")
      .populate("linkId", "code domain")
      .lean(),
  ]);
  return [
    ...events.map(eventEntry),
    ...audits.map(auditEntry),
    ...clicks.map((click) => ({
      id: String(click._id),
      kind: "click",
      at: click.clickedAt,
      who: "Link visitor",
      code: click.linkId?.code ?? "(deleted)",
      domain: click.linkId?.domain ?? null,
      qr: click.source === "qr",
      source: sourceFromDomain(click.referrer),
      ...place(click),
    })),
  ]
    .sort(newestFirst)
    .slice(0, FEED_SIZE);
}

// What one visitor did, newest first. A guest: this visit. A logged-in user:
// their visits and account activity. null when the visit isn't known.
export async function getJourney(visitId) {
  const last = await SiteEventModel.findOne({ visitId }).sort({ at: -1 }).populate("userId", "email name plan createdAt").lean();
  if (!last) return null;
  const user = last.userId;
  const [events, audits] = await Promise.all([
    SiteEventModel.find({ $and: [user ? { $or: [{ visitId }, { userId: user._id }] } : { visitId }, NOT_LOGGED_TWICE] })
      .sort({ at: -1 })
      .limit(JOURNEY_SIZE)
      .populate("userId", "email")
      .lean(),
    user ? AuditLogModel.find({ userId: user._id }).sort({ createdAt: -1 }).limit(JOURNEY_SIZE).populate("userId", "email").lean() : [],
  ]);
  return {
    name: user?.email ?? guestName(last.visitorHash),
    plan: user?.plan ?? null,
    joined: user?.createdAt ?? null,
    source: last.source,
    ...place(last),
    device: last.device,
    browser: last.browser,
    os: last.os,
    steps: [...events.map(eventEntry), ...audits.map(auditEntry)].sort(newestFirst).slice(0, JOURNEY_SIZE),
  };
}

// ---- Totals for a range --------------------------------------------------------------

const top = (field) => [{ $group: { _id: field, count: { $sum: 1 } } }, { $sort: { count: -1, _id: 1 } }, { $limit: TOP }];
const asRows = (rows) => rows.map(({ _id, count }) => ({ name: _id ?? "Unknown", count }));
const countIf = (condition) => ({ $sum: { $cond: [condition, 1, 0] } });

export async function getTraffic(range = "today", now = new Date()) {
  const days = RANGES[range];
  const start = new Date(istDayStart(now).getTime() - (days - 1) * DAY_MS);
  const firstDay = istDay(start);
  const inRange = { at: { $gte: start }, team: false };
  const activeSince = (n) =>
    SiteEventModel.distinct("userId", { userId: { $ne: null }, team: false, at: { $gte: new Date(now.getTime() - n * DAY_MS) } });

  const [[visits], pages, actions, newUsers, links, bulk, clickStats, apiKeys, domains, plans, dau, wau, mau, failedLogins, unsafeLinks] =
    await Promise.all([
      visitSummary(inRange, days),
      SiteEventModel.aggregate([{ $match: { ...inRange, type: "view" } }, ...top("$path")]),
      SiteEventModel.aggregate([{ $match: { ...inRange, type: "action" } }, { $group: { _id: "$action", count: { $sum: 1 } } }]),
      UserModel.find({ createdAt: { $gte: start } }).select("_id").lean(),
      linkSummary(start),
      AuditLogModel.aggregate([
        { $match: { action: "link.bulk_created", createdAt: { $gte: start } } },
        { $group: { _id: null, count: { $sum: "$details.created" } } },
      ]),
      clickSummary(firstDay),
      ApiKeyModel.countDocuments({ createdAt: { $gte: start } }),
      DomainModel.countDocuments({ createdAt: { $gte: start } }),
      AuditLogModel.countDocuments({ action: "plan.changed", createdAt: { $gte: start } }),
      activeSince(1),
      activeSince(7),
      activeSince(30),
      AuditLogModel.countDocuments({ action: "login_failed", createdAt: { $gte: new Date(now.getTime() - DAY_MS) } }),
      LinkModel.countDocuments({ safetyStatus: "unsafe", isDeleted: false }),
    ]);

  const newUserIds = newUsers.map((user) => user._id);
  const [signupSources, activated] = await Promise.all([
    SiteEventModel.aggregate([
      { $match: { userId: { $in: newUserIds }, team: false } },
      { $sort: { at: 1 } },
      { $group: { _id: "$userId", source: { $first: "$source" } } },
      { $group: { _id: "$source", count: { $sum: 1 } } },
    ]),
    LinkModel.distinct("userId", { userId: { $in: newUserIds } }),
  ]);
  const signupsBySource = new Map(signupSources.map((row) => [row._id, row.count]));
  const knownSignups = signupSources.reduce((sum, row) => sum + row.count, 0);

  // Sources: visits and the sign-ups they brought (keep sign-up sources even if outside top 10 visits).
  const sourceMap = new Map(visits.sources.map(({ _id, count }) => [_id, { name: _id, count, signups: signupsBySource.get(_id) ?? 0 }]));
  for (const [name, signups] of signupsBySource) {
    if (!sourceMap.has(name)) sourceMap.set(name, { name, count: 0, signups });
  }
  const sources = [...sourceMap.values()].sort(
    (a, b) => b.count - a.count || b.signups - a.signups || String(a.name).localeCompare(String(b.name)),
  );

  const totals = visits.totals[0] ?? { visits: 0, views: 0, onePage: 0 };
  const visitors = visits.visitors[0]?.count ?? 0;
  const did = Object.fromEntries(actions.map((row) => [row._id, row.count]));
  const made = links[0] ?? {};
  const series = new Map(visits.series.map((row) => [row._id, row.count]));
  const slots = days === 1
    ? Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, "0"))
    : istDaysBetween(firstDay, istDay(now));

  return {
    generatedAt: now.toISOString(),
    range,
    visitors,
    visits: totals.visits,
    views: totals.views,
    onePageVisits: totals.onePage,
    signups: newUserIds.length,
    signupsWithoutSource: newUserIds.length - knownSignups,
    activated: activated.length,
    activeUsers: { day: dau.length, week: wau.length, month: mau.length },
    series: slots.map((slot) => ({ slot, visits: series.get(slot) ?? 0 })),
    sources,
    countries: asRows(visits.countries),
    cities: visits.cities.map(({ _id, count }) => ({ name: _id.city, country: _id.country, count })),
    devices: asRows(visits.devices),
    browsers: asRows(visits.browsers),
    campaigns: asRows(visits.campaigns),
    landings: asRows(visits.landings),
    pages: asRows(pages),
    services: [
      { name: "Short links: without an account", count: made.guest ?? 0 },
      { name: "Short links: dashboard, bulk included", count: made.dashboard ?? 0 },
      { name: "Short links: API", count: made.api ?? 0 },
      { name: "Bulk shortener (links made)", count: bulk[0]?.count ?? 0 },
      { name: "Clicks on short links", count: clickStats.clicks },
      { name: "QR code scans", count: clickStats.qr },
      { name: "QR codes downloaded", count: did.qr_download ?? 0 },
      { name: "Short links copied", count: did.link_copied ?? 0 },
      { name: "Custom aliases", count: made.alias ?? 0 },
      { name: "Password links", count: made.password ?? 0 },
      { name: "Links with expiry or click limit", count: made.expiry ?? 0 },
      { name: "Smart routing", count: made.routing ?? 0 },
      { name: "API keys created", count: apiKeys },
      { name: "Custom domains added", count: domains },
      { name: "Plan changes", count: plans },
    ].sort((a, b) => b.count - a.count),
    clickSources: clickStats.sources,
    clickCountries: clickStats.countries,
    failedLogins,
    unsafeLinks,
  };
}

// First one row per visit, then every breakdown from those rows, so all the
// lists count the same thing (visits).
function visitSummary(inRange, days) {
  const slot = days === 1 ? "%H" : "%Y-%m-%d";
  return SiteEventModel.aggregate([
    { $match: inRange },
    { $sort: { at: 1 } },
    {
      $group: {
        _id: "$visitId",
        hash: { $first: "$visitorHash" },
        start: { $first: "$at" },
        landing: { $first: "$path" },
        // The last one: a visitor who comes back in from Instagram during the
        // same visit is counted for Instagram (lib/siteVisits.js).
        source: { $last: "$source" },
        campaign: { $last: "$campaign" },
        country: { $first: "$country" },
        city: { $first: "$city" },
        device: { $first: "$device" },
        browser: { $first: "$browser" },
        views: countIf({ $eq: ["$type", "view"] }),
        events: { $sum: 1 },
      },
    },
    {
      $facet: {
        totals: [
          { $group: { _id: null, visits: { $sum: 1 }, views: { $sum: "$views" }, onePage: countIf({ $eq: ["$events", 1] }) } },
        ],
        visitors: [{ $group: { _id: "$hash" } }, { $count: "count" }],
        series: [
          { $group: { _id: { $dateToString: { format: slot, date: "$start", timezone: "+05:30" } }, count: { $sum: 1 } } },
        ],
        sources: top("$source"),
        campaigns: [{ $match: { campaign: { $ne: null } } }, ...top("$campaign")],
        countries: top("$country"),
        cities: [{ $match: { city: { $ne: null } } }, ...top({ city: "$city", country: "$country" })],
        devices: top("$device"),
        browsers: top("$browser"),
        landings: top("$landing"),
      },
    },
  ]);
}

// Links made in the range, and which options they use (deleted links too: they
// were still made).
function linkSummary(start) {
  const isSet = (field) => ({ $gt: [field, null] });
  const via = (way) => countIf({ $eq: ["$createdVia", way] });
  const notEmpty = (field) => ({ $gt: [{ $size: { $ifNull: [field, []] } }, 0] });
  return LinkModel.aggregate([
    { $match: { createdAt: { $gte: start } } },
    {
      $group: {
        _id: null,
        guest: via("guest"),
        dashboard: via("dashboard"),
        api: via("api"),
        alias: countIf("$isCustomAlias"),
        password: countIf(isSet("$passwordHash")),
        expiry: countIf({ $or: [isSet("$expiresAt"), isSet("$maxClicks")] }),
        routing: countIf({ $or: [notEmpty("$routing.rules"), notEmpty("$routing.variants")] }),
      },
    },
  ]);
}

// Clicks on everybody's short links, from the daily totals (lib/stats.js).
async function clickSummary(firstDay) {
  const breakdown = (field) => [
    { $project: { entry: { $objectToArray: { $ifNull: [`$${field}`, {}] } } } },
    { $unwind: "$entry" },
    { $group: { _id: "$entry.k", count: { $sum: "$entry.v" } } },
    { $sort: { count: -1 } },
  ];
  const [stats] = await DailyStatModel.aggregate([
    { $match: { day: { $gte: firstDay } } },
    {
      $facet: {
        totals: [{ $group: { _id: null, clicks: { $sum: "$clicks" }, qr: { $sum: "$qrClicks" } } }],
        referrers: breakdown("byReferrer"),
        countries: [...breakdown("byCountry"), { $limit: TOP }],
      },
    },
  ]);

  // l.instagram.com and instagram.com are both "Instagram".
  const sources = new Map();
  for (const { _id, count } of stats.referrers) {
    const domain = decodeReferrer(_id);
    const name = domain === DIRECT ? DIRECT : sourceFromDomain(domain);
    sources.set(name, (sources.get(name) ?? 0) + count);
  }
  return {
    clicks: stats.totals[0]?.clicks ?? 0,
    qr: stats.totals[0]?.qr ?? 0,
    sources: [...sources].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, TOP),
    countries: asRows(stats.countries),
  };
}
