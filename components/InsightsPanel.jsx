"use client";

import { useEffect, useState } from "react";

// "Smart insights" on the dashboard overview: plain-English cards and a
// clicks-by-hour strip, all from GET /api/analytics/insights (real clicks;
// lib/insights.js shows how each number is worked out).

const TONES = {
  good: { icon: "📈", ring: "border-emerald-200 bg-emerald-50/60" },
  warn: { icon: "📉", ring: "border-amber-200 bg-amber-50/60" },
  info: { icon: "💡", ring: "border-blue-200 bg-blue-50/50" },
};
const ICONS = { forecast: "🔮", peak: "⏰", spike: "⚡", mover: "🚀" };

export default function InsightsPanel() {
  const [state, setState] = useState({ status: "loading" });

  useEffect(() => {
    let ignore = false;
    fetch("/api/analytics/insights")
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!res.ok) throw new Error(body?.error?.message ?? "Could not load insights.");
        return body;
      })
      .then((data) => !ignore && setState({ status: "ready", data }))
      .catch((error) => !ignore && setState({ status: "error", error: error.message }));
    return () => {
      ignore = true;
    };
  }, []);

  if (state.status === "loading") {
    return <section aria-busy="true" className="h-40 animate-pulse rounded-2xl border border-zinc-200 bg-white" />;
  }
  if (state.status === "error") {
    return (
      <section className="rounded-2xl border border-zinc-200 bg-white p-4 text-sm text-red-600" role="alert">
        {state.error}
      </section>
    );
  }

  const { cards, hours } = state.data;
  return (
    <section aria-labelledby="insights-title" className="rounded-2xl border border-zinc-200 bg-white p-4">
      <h2 id="insights-title" className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <span aria-hidden="true">✨</span> Smart insights
      </h2>
      {cards.length === 0 ? (
        <p className="text-sm text-zinc-500">Share your links for a few days and insights about your clicks will show up here.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((card) => {
            const tone = TONES[card.tone] ?? TONES.info;
            return (
              <li key={card.id} className={`rounded-xl border p-3 ${tone.ring}`}>
                <p className="flex items-start gap-2 text-sm font-semibold">
                  <span aria-hidden="true">{ICONS[card.id] ?? tone.icon}</span>
                  {card.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-600">{card.text}</p>
              </li>
            );
          })}
        </ul>
      )}
      <HourStrip hours={hours} />
    </section>
  );
}

// 24 small bars: clicks per Indian hour over the last 30 days.
function HourStrip({ hours }) {
  const max = Math.max(...hours);
  if (max === 0) return null;
  return (
    <figure className="mt-4">
      <figcaption className="mb-2 text-xs text-zinc-500">Clicks by hour of day (IST, last 30 days)</figcaption>
      <div className="flex h-16 items-end gap-0.5" role="img" aria-label={`Busiest hour: ${hours.indexOf(max)}:00 IST`}>
        {hours.map((count, hour) => (
          <div
            key={hour}
            title={`${String(hour).padStart(2, "0")}:00 · ${count} clicks`}
            className={`flex-1 rounded-t ${count === max ? "bg-orange-500" : "bg-orange-200"}`}
            style={{ height: `${Math.max(4, (count / max) * 100)}%` }}
          />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-zinc-400">
        <span>00</span>
        <span>06</span>
        <span>12</span>
        <span>18</span>
        <span>23</span>
      </div>
    </figure>
  );
}
