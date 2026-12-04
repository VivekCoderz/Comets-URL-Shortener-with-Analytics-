"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AnalyticsBreakdownCharts from "@/components/charts/AnalyticsBreakdownCharts";
import DailyChart from "@/components/charts/DailyChart";
import InsightsPanel from "@/components/InsightsPanel";

// The dashboard overview (PRD FR-14, page /dashboard): cards, clicks per day
// across all links, the busiest links, and breakdowns.
// Data: GET /api/analytics/overview?range=7|30|90.

const RANGES = [7, 30, 90];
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
  const [range, setRange] = useState(30);
  const [result, setResult] = useState(null);

  useEffect(() => {
    let ignore = false;
    fetch(`/api/analytics/overview?range=${range}`)
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok)
          throw new Error(body.error?.message ?? "Could not load the overview");
        return body;
      })
      .then((data) => !ignore && setResult({ range, data }))
      .catch((error) => !ignore && setResult({ range, error: error.message }));
    return () => {
      ignore = true;
    };
  }, [range]);

  const loading = result?.range !== range;
  const data = loading ? null : result.data;
  const error = loading ? null : result.error;
  const totals = data?.totals;

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
          <p className="text-sm text-zinc-500">
            All your links, last {range} days (India time).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Date range"
            className="flex rounded-lg border border-zinc-200 bg-white p-0.5"
          >
            {RANGES.map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setRange(days)}
                aria-pressed={range === days}
                className={`rounded-md px-3 py-1 text-sm ${
                  range === days
                    ? "bg-orange-600 text-white"
                    : "text-zinc-600 hover:bg-zinc-100"
                }`}
              >
                {days}d
              </button>
            ))}
          </div>
          <Link
            href="/dashboard/links"
            className="rounded-lg bg-linear-to-r from-orange-500 to-orange-600 px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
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
        <Card label={`Clicks (${range}d)`} value={totals?.clicks ?? "–"} />
        <Card
          label={`Unique visitors (${range}d)`}
          value={totals?.uniqueClicks ?? "–"}
        />
        <Card label={`QR scans (${range}d)`} value={totals?.qrClicks ?? "–"} />
        <Card
          label={`Refreshes (${range}d)`}
          value={totals?.refreshes ?? "–"}
          hint="Not counted as clicks"
        />
      </div>

      {/* Trend, forecast, best hour… from real clicks (lib/insights.js). */}
      <InsightsPanel />

      <section className="rounded-2xl border border-zinc-200 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold">
          Clicks per day, all links
        </h2>
        {data ? (
          <DailyChart data={data.daily} />
        ) : (
          <p className="flex h-64 items-center justify-center text-sm text-zinc-500">
            {error ? "No data" : "Loading…"}
          </p>
        )}
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold">Top links ({range}d)</h2>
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

      {data && (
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
