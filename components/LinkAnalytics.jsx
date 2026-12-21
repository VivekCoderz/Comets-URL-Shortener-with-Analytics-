"use client";

import { useEffect, useState } from "react";
import AnalyticsBreakdownCharts from "@/components/charts/AnalyticsBreakdownCharts";
import DailyChart from "@/components/charts/DailyChart";
import { GroupPicker, longDay, RangePicker, rangeQuery } from "@/components/charts/RangePicker";

const numberFormat = new Intl.NumberFormat("en-IN");

function StatCard({ label, value, dashed = false }) {
  return (
    <div
      className={`rounded-xl border bg-white p-4 ${dashed ? "border-dashed border-zinc-300" : "border-zinc-200"}`}
    >
      <p className="text-xs text-zinc-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold">
        {numberFormat.format(value)}
      </p>
    </div>
  );
}

// The analytics part of the link details page (Screen 08): the 4 boxes,
// the 7d / 30d / 90d / Custom range, the clicks chart (by day, week or month)
// and the breakdown charts.
// Data comes from Tripti's GET /api/links/[id]/analytics?range=7|30|90 (CMT-26),
// or ?from=…&to=… for a custom range, plus &group=day|week|month.
export default function LinkAnalytics({ linkId }) {
  // { range: 7 } (a button) or { from, to } (custom), see RangePicker.
  const [selection, setSelection] = useState({ range: 7 });
  const [group, setGroup] = useState("day");
  // The query string of the current choice, e.g. "range=7&group=day".
  const query = rangeQuery(selection, group);
  // { query, data } or { query, error }. Keeping the query lets us tell an
  // old answer from the answer for the range the user has now picked.
  const [result, setResult] = useState(null);

  useEffect(() => {
    // If the user picks another range before this answer arrives, ignore it.
    let ignore = false;

    fetch(`/api/links/${linkId}/analytics?${query}`)
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok)
          throw new Error(body.error?.message ?? "Could not load analytics");
        return body;
      })
      .then((data) => !ignore && setResult({ query, data }))
      .catch((error) => !ignore && setResult({ query, error: error.message }));

    return () => {
      ignore = true;
    };
  }, [linkId, query]);

  const loading = result?.query !== query;
  const data = loading ? null : result.data;
  const error = loading ? null : result.error;

  return (
    <div className="flex flex-col gap-4">
      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600"
        >
          {error}
        </p>
      )}

      {/* Total clicks already exclude bots and refreshes (PRD 7.7).
          Refreshes are shown only in the dashed "Extra details" box. */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total clicks" value={data?.totals.clicks ?? 0} />
        <StatCard
          label="Unique clicks"
          value={data?.totals.uniqueClicks ?? 0}
        />
        <StatCard label="QR scans" value={data?.totals.qrClicks ?? 0} />
        <StatCard
          label="Extra details: refreshes"
          value={data?.totals.refreshes ?? 0}
          dashed
        />
      </div>

      <section className="rounded-xl border border-zinc-200 bg-white p-4">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold">Clicks per {group}</h2>
              <GroupPicker group={group} onChange={setGroup} activeClass="bg-blue-600 text-white" />
            </div>
            {data && (
              <p className="text-xs text-zinc-500">
                {longDay(data.from)} – {longDay(data.to)} (India time)
                {group === "week" && ", weeks start on Monday"}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-start justify-end gap-2">
            {/* Pro and Business feature: the route answers 403 PLAN_REQUIRED on Free.
                The file has the same days as the chart. */}
            <a
              href={`/api/links/${linkId}/analytics/export?${rangeQuery(selection)}`}
              className="rounded-lg border border-zinc-200 px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100"
              title="Download the daily numbers and breakdowns (Pro and Business)"
            >
              Export CSV
            </a>
            <RangePicker selection={selection} onChange={setSelection} activeClass="bg-blue-600 text-white" />
          </div>
        </div>

        {data ? (
          <DailyChart data={data.series} group={data.group} />
        ) : (
          <p className="flex h-64 items-center justify-center text-sm text-zinc-500">
            {error ? "No data" : "Loading…"}
          </p>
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
