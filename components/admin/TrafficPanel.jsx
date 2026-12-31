"use client";

import { useState } from "react";
import { BarList, box, countryName, number, pageName, Section, StatCard } from "@/components/admin/ui";
import { useLive } from "@/components/admin/useLive";

// Visits, sources, countries and most used services for a chosen range, from
// GET /api/admin/traffic (lib/adminTraffic.js).

const TRAFFIC_MS = 15_000;
const RANGES = [
  ["today", "Today"],
  ["7d", "7 days"],
  ["30d", "30 days"],
];

const dayFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const slotLabel = (slot) => (slot.length === 2 ? `${slot}:00` : dayFormat.format(new Date(`${slot}T00:00:00Z`)));

const percent = (part, whole) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : "—");

// Visits per hour (today) or per day. One series, so the title names it.
function VisitsChart({ series, range }) {
  const [active, setActive] = useState(null);
  const max = Math.max(1, ...series.map((point) => point.visits));
  const busiest = series.reduce((best, point) => (point.visits > best.visits ? point : best), series[0]);
  const shown = series.find((point) => point.slot === active) ?? busiest;
  const title = range === "today" ? "Visits per hour" : "Visits per day";
  return (
    <div className={`${box} p-4`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold">{title}</h3>
        <p className="text-xs text-zinc-500">
          {active ? "" : "Busiest: "}
          {slotLabel(shown.slot)}, {number(shown.visits)} {shown.visits === 1 ? "visit" : "visits"}
        </p>
      </div>
      <ol className="mt-4 flex h-36 items-stretch border-b border-zinc-200" aria-label={title} onMouseLeave={() => setActive(null)}>
        {series.map((point) => (
          <li
            key={point.slot}
            className="flex flex-1 items-end px-px"
            onMouseEnter={() => setActive(point.slot)}
            onClick={() => setActive(point.slot)}
          >
            <span className="sr-only">{`${slotLabel(point.slot)}: ${point.visits}`}</span>
            <span
              aria-hidden="true"
              className={`mx-auto w-full max-w-6 rounded-t ${active === point.slot ? "bg-orange-700" : "bg-orange-500"}`}
              style={{ height: `${(point.visits / max) * 100}%` }}
            />
          </li>
        ))}
      </ol>
      <div aria-hidden="true" className="mt-1.5 flex justify-between text-xs text-zinc-500">
        <span>{slotLabel(series[0].slot)}</span>
        <span>{slotLabel(series[Math.floor(series.length / 2)].slot)}</span>
        <span>{slotLabel(series.at(-1).slot)}</span>
      </div>
    </div>
  );
}

const rows = (list, label = (name) => name) => list.map((row) => ({ key: row.name, label: label(row.name), count: row.count }));

export default function TrafficPanel() {
  const [range, setRange] = useState("today");
  const { data, error } = useLive(`/api/admin/traffic?range=${range}`, TRAFFIC_MS);
  const traffic = data?.traffic;

  const picker = (
    <div role="group" aria-label="Range" className="flex rounded-lg border border-zinc-200 bg-white p-0.5 text-sm">
      {RANGES.map(([value, label]) => (
        <button
          key={value}
          type="button"
          aria-pressed={range === value}
          onClick={() => setRange(value)}
          className={`rounded-md px-3 py-1.5 font-medium ${range === value ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-zinc-100"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );

  return (
    <>
      <Section
        title="Visitors"
        note="Visits to our own pages, without bots and without the team. Updates every 15 seconds."
        action={picker}
      >
        {!traffic ? (
          <p className={`${box} px-5 py-8 text-center text-sm text-zinc-500`}>{error || "Loading…"}</p>
        ) : (
          <>
            {error && <p role="alert" className="text-sm text-amber-700">Could not update just now. Trying again.</p>}
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <StatCard label="Visitors" value={traffic.visitors} note={traffic.range === "today" ? "different people" : "each person once per day"} />
              <StatCard label="Visits" value={traffic.visits} note={`${number(traffic.views)} pages opened`} />
              <StatCard label="Left after one page" value={percent(traffic.onePageVisits, traffic.visits)} note={`${number(traffic.onePageVisits)} visits`} />
              <StatCard label="Active accounts today" value={traffic.activeUsers.day} note={`${number(traffic.activeUsers.week)} in 7 days · ${number(traffic.activeUsers.month)} in 30 days`} />
              <StatCard
                label="Sign-ups"
                value={traffic.signups}
                note={`${percent(traffic.signups, traffic.visitors)} of visitors${traffic.signupsWithoutSource > 0 ? ` · ${number(traffic.signupsWithoutSource)} without source` : ""}`}
              />
              <StatCard label="New accounts that made a link" value={percent(traffic.activated, traffic.signups)} note={`${number(traffic.activated)} of ${number(traffic.signups)}`} />
              <StatCard label="Failed logins" value={traffic.failedLogins} note="last 24 hours" />
              <StatCard label="Unsafe links" value={traffic.unsafeLinks} note="found by the safety check" />
            </div>
            <VisitsChart series={traffic.series} range={traffic.range} />
            <div className="grid gap-3 md:grid-cols-2">
              <BarList
                title="Where visitors came from"
                rows={traffic.sources.map((row) => ({
                  label: row.name,
                  count: row.count,
                  note: row.signups > 0 ? `${number(row.signups)} signed up` : "",
                }))}
              />
              <BarList title="Countries" rows={rows(traffic.countries, countryName)} />
              <BarList title="Most opened pages" rows={rows(traffic.pages, pageName)} />
              <BarList title="First page of the visit" rows={rows(traffic.landings, pageName)} />
              <BarList
                title="Cities (approx. from IP)"
                empty="No city data yet (ISPs may map to a nearby city)."
                rows={traffic.cities.map((row) => ({ key: `${row.country}-${row.name}`, label: `${row.name}, ${countryName(row.country)}`, count: row.count }))}
              />
              <BarList title="Campaigns (utm_campaign)" rows={rows(traffic.campaigns)} empty="No visits from a link with utm_campaign." />
              <BarList title="Devices" rows={rows(traffic.devices, (name) => name[0].toUpperCase() + name.slice(1))} />
              <BarList title="Browsers" rows={rows(traffic.browsers)} />
            </div>
          </>
        )}
      </Section>

      {traffic && (
        <Section title="Which services people use" note={`Same range as above: ${RANGES.find(([value]) => value === traffic.range)[1].toLowerCase()}.`}>
          <div className="grid items-start gap-3 md:grid-cols-2">
            <BarList title="Most used first" rows={rows(traffic.services)} />
            <div className="grid gap-3">
              <BarList title="Short-link clicks: from where" rows={rows(traffic.clickSources)} empty="No clicks in this range." />
              <BarList title="Short-link clicks: countries" rows={rows(traffic.clickCountries, countryName)} empty="No clicks in this range." />
            </div>
          </div>
        </Section>
      )}
    </>
  );
}
