// Recomputes DailyStat numbers straight from raw Click documents.
// Used by scripts/seed.js (to write matching stats for the demo clicks) and by
// scripts/verifyStats.js (to check the stats the click flush wrote, test T15).
// Same rules as rollupClicks() in lib/stats.js: bots are skipped, refreshes
// only count as refreshes, unique = distinct visitorHash per link per IST day.

import { istDay } from "../lib/time.js";

const encodeKey = (value, fallback = "Unknown") =>
  (String(value ?? "").trim() || fallback).replaceAll(".", "_").replace(/^\$/, "_");

export function statsFromClicks(clicks) {
  const groups = new Map();
  for (const click of clicks) {
    if (click.isBot) continue;
    const day = istDay(new Date(click.clickedAt));
    const key = `${click.linkId}|${day}`;
    if (!groups.has(key)) {
      groups.set(key, {
        linkId: click.linkId,
        userId: click.userId ?? null,
        day,
        clicks: 0,
        refreshes: 0,
        qrClicks: 0,
        visitors: new Set(),
        byCountry: {},
        byDevice: {},
        byBrowser: {},
        byOs: {},
        byReferrer: {},
      });
    }
    const stat = groups.get(key);
    if (click.isRefresh) {
      stat.refreshes += 1;
      continue;
    }
    stat.clicks += 1;
    if (click.source === "qr") stat.qrClicks += 1;
    stat.visitors.add(click.visitorHash);
    const bump = (field, value, fallback) => {
      const name = encodeKey(value, fallback);
      stat[field][name] = (stat[field][name] ?? 0) + 1;
    };
    bump("byCountry", click.country);
    bump("byDevice", click.device);
    bump("byBrowser", click.browser);
    bump("byOs", click.os);
    bump("byReferrer", click.referrer, "Direct");
  }
  return [...groups.values()].map(({ visitors, ...stat }) => ({ ...stat, uniqueClicks: visitors.size }));
}
