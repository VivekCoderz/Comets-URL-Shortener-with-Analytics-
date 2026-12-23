"use client";

import { useState } from "react";
import AnalyticsBreakdownCharts from "@/components/charts/AnalyticsBreakdownCharts";
import DailyChart from "@/components/charts/DailyChart";

// The analytics screen of one link, filled with made-up numbers, for
// /sample-analytics. It uses the same charts as the real page
// (components/LinkAnalytics.jsx) but never asks the server for anything.
// The page must always say that these numbers are an example.

// Clicks per day, 1 to 30 November 2026 (the 1st is a Sunday).
const DAILY = [
  58, 21, 24, 27, 31, 40, 62, 66, 25, 28, 26, 35, 47, 71, 74, 29, 31, 34, 33, 52,
  78, 83, 32, 36, 35, 41, 57, 86, 91, 38,
];
const SERIES = DAILY.map((clicks, index) => {
  const day = `2026-11-${String(index + 1).padStart(2, "0")}`;
  return { start: day, end: day, clicks };
});

// Percent of all clicks. Each list adds up to 100.
const SHARES = {
  byCountry: { India: 91, "United Arab Emirates": 5, Nepal: 3, "United States": 1 },
  byReferrer: { Direct: 58, "google.com": 17, "instagram.com": 15, "whatsapp.com": 10 },
  byDevice: { mobile: 88, desktop: 9, tablet: 3 },
  byBrowser: { Chrome: 71, Safari: 19, "Samsung Internet": 7, Firefox: 3 },
};

// Shares of `total` as whole numbers that add up to exactly `total`
// (the biggest entry, listed first, takes what rounding leaves over).
function split(total, shares) {
  const counts = Object.entries(shares).map(([label, percent]) => [label, Math.round((total * percent) / 100)]);
  counts[0][1] += total - counts.reduce((sum, [, count]) => sum + count, 0);
  return Object.fromEntries(counts);
}

const RANGES = [7, 30];
const numberFormat = new Intl.NumberFormat("en-IN");

export default function SampleDashboard() {
  const [range, setRange] = useState(30);
  const series = SERIES.slice(-range);
  const total = series.reduce((sum, day) => sum + day.clicks, 0);
  const cards = [
    ["Total clicks", total],
    ["Unique clicks", Math.round(total * 0.81)],
    ["QR scans", Math.round(total * 0.58)],
  ];

  return (
    <section aria-label="Sample analytics" className="flex flex-col gap-4 rounded-3xl bg-zinc-100 p-3 text-zinc-900 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="min-w-0">
          <p className="font-mono text-lg font-semibold break-all">cometurl.vercel.app/sample-cafe-menu</p>
          <p className="text-sm text-zinc-500">Menu QR code of a made-up café</p>
        </div>
        <p className="rounded-full bg-amber-200 px-3 py-1 text-sm font-semibold text-amber-950">Sample data, not a real link</p>
      </div>

      <dl className="grid grid-cols-3 gap-2 sm:gap-3">
        {cards.map(([label, value]) => (
          <div key={label} className="rounded-xl border border-zinc-200 bg-white p-3 sm:p-4">
            <dt className="text-xs text-zinc-500">{label}</dt>
            <dd className="mt-1 text-2xl font-semibold">{numberFormat.format(value)}</dd>
          </div>
        ))}
      </dl>

      <div className="rounded-xl border border-zinc-200 bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold">Clicks per day</h2>
          <div role="group" aria-label="Date range" className="flex rounded-lg border border-zinc-200 p-0.5">
            {RANGES.map((days) => (
              <button
                key={days}
                type="button"
                aria-pressed={range === days}
                onClick={() => setRange(days)}
                className={`rounded-md px-3 py-1 text-sm ${range === days ? "bg-blue-600 text-white" : "text-zinc-600 hover:bg-zinc-100"}`}
              >
                {days} days
              </button>
            ))}
          </div>
        </div>
        <DailyChart data={series} />
      </div>

      <AnalyticsBreakdownCharts
        byCountry={split(total, SHARES.byCountry)}
        byReferrer={split(total, SHARES.byReferrer)}
        byDevice={split(total, SHARES.byDevice)}
        byBrowser={split(total, SHARES.byBrowser)}
      />
    </section>
  );
}
