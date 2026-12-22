"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AnalyticsBreakdownCharts from "@/components/charts/AnalyticsBreakdownCharts";
import DailyChart from "@/components/charts/DailyChart";
import { GroupPicker, longDay, RangePicker, rangeLabel, rangeQuery } from "@/components/charts/RangePicker";
import GettingStarted from "@/components/GettingStarted";
import InsightsPanel from "@/components/InsightsPanel";

// The dashboard overview (PRD FR-14, page /dashboard): cards, clicks per day
// across all links, the busiest links, and breakdowns.
// Data: GET /api/analytics/overview?range=7|30|90 (or ?from=…&to=…), &group=day|week|month.

const numberFormat = new Intl.NumberFormat("en-IN");

function Card({ label, value, hint, accent }) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4">
      <p className="text-xs font-medium text-zinc-500">{label}</p>
      <p
        className={`mt-1 text-2xl font-semibold tabular-nums ${accent ?? "text-zinc-900"}`}
      >
        {typeof value === "number" ? numberFormat.format(value) : value}
      </p>
      {hint && <p className="mt-1 text-xs text-zinc-500">{hint}</p>}
    </div>
  );
}

export default function OverviewDashboard() {
  // { range: 30 } (a button) or { from, to } (custom), see RangePicker.
  const [selection, setSelection] = useState({ range: 30 });
  const [group, setGroup] = useState("day");
  const query = rangeQuery(selection, group);
  const label = rangeLabel(selection); // "30d" or "custom range"
  const [result, setResult] = useState(null);

  useEffect(() => {
    let ignore = false;
    fetch(`/api/analytics/overview?${query}`)
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok)
          throw new Error(body.error?.message ?? "Could not load the overview");
        return body;
      })
      .then((data) => !ignore && setResult({ query, data }))
      .catch((error) => !ignore && setResult({ query, error: error.message }));
    return () => {
      ignore = true;
    };
  }, [query]);

  const loading = result?.query !== query;
  const data = loading ? null : result.data;
  const error = loading ? null : result.error;
  const totals = data?.totals;

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
          <p className="text-sm text-zinc-500">
            {selection.from
              ? `All your links, ${longDay(selection.from)} – ${longDay(selection.to)} (India time).`
              : `All your links, last ${selection.range} days (India time).`}
          </p>
        </div>
        <div className="flex flex-wrap items-start gap-2">
          <RangePicker selection={selection} onChange={setSelection} />
          <Link
            href="/dashboard/links"
            className="rounded-lg bg-linear-to-r from-orange-500 to-orange-600 px-4 py-2 text-sm font-semibold whitespace-nowrap text-white hover:opacity-90"
          >
            + New link
          </Link>
        </div>
      </header>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600"
        >
          {error}
        </p>
      )}

      {/* First steps for new accounts; hides itself when they are done. */}
      {totals && <GettingStarted totals={totals} />}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card
          label="Total links"
          value={totals?.links ?? "–"}
          hint={totals && `${totals.activeLinks} active`}
        />
        <Card
          label="All-time clicks"
          value={totals?.allTimeClicks ?? "–"}
          hint="Bots and refreshes excluded"
        />
        <Card
          label="Clicks today"
          value={totals?.clicksToday ?? "–"}
          accent="text-orange-600"
        />
        <Card
          label="Links left today"
          value={data ? `${data.quota.remaining} / ${data.quota.limit}` : "–"}
          hint="Resets at midnight (IST)"
        />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card label={`Clicks (${label})`} value={totals?.clicks ?? "–"} />
        <Card
          label={`Unique visitors (${label})`}
          value={totals?.uniqueClicks ?? "–"}
        />
        <Card label={`QR scans (${label})`} value={totals?.qrClicks ?? "–"} />
        <Card
          label={`Refreshes (${label})`}
          value={totals?.refreshes ?? "–"}
          hint="Not counted as clicks"
        />
      </div>

      {/* Trend, forecast, best hour… from real clicks (lib/insights.js). */}
      <InsightsPanel />

      <section className="rounded-2xl border border-zinc-200 bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold">
            Clicks per {group}, all links
          </h2>
          <GroupPicker group={group} onChange={setGroup} />
          {group === "week" && (
            <span className="text-xs text-zinc-500">Weeks start on Monday</span>
          )}
        </div>
        {data ? (
          <DailyChart data={data.series} group={data.group} />
        ) : (
          <p className="flex h-64 items-center justify-center text-sm text-zinc-500">
            {error ? "No data" : "Loading…"}
          </p>
        )}
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold">Top links ({label})</h2>
        {!data ? (
          <p className="text-sm text-zinc-500">
            {error ? "No data" : "Loading…"}
          </p>
        ) : data.topLinks.length === 0 ? (
          <p className="text-sm text-zinc-500">
            No clicks in this period yet. Share a link and the busiest ones will
            show up here.
          </p>
        ) : (
          <ol className="divide-y divide-zinc-100">
            {data.topLinks.map((link, index) => (
              <li key={link.id} className="flex items-center gap-3 py-2.5">
                <span className="w-5 text-sm font-semibold text-zinc-400">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/dashboard/links/${link.id}`}
                    className="font-mono text-sm font-semibold text-orange-700 hover:underline"
                  >
                    /{link.code}
                  </Link>
                  <p
                    className="truncate text-xs text-zinc-500"
                    title={link.longUrl}
                  >
                    {link.title ? `${link.title} · ` : ""}
                    {link.longUrl.replace(/^https?:\/\//, "")}
                  </p>
                </div>
                <span className="text-sm font-semibold tabular-nums">
                  {numberFormat.format(link.rangeClicks)}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {/* Four empty boxes say nothing, so wait for the first click. */}
      {totals?.clicks > 0 && (
        <AnalyticsBreakdownCharts
          byCountry={data.breakdowns.country}
          byReferrer={data.breakdowns.referrer}
          byDevice={data.breakdowns.device}
          byBrowser={data.breakdowns.browser}
        />
      )}
    </div>
  );
}
