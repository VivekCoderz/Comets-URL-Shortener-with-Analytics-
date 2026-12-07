"use client";

import { useState } from "react";
import { istDay } from "@/lib/time";
import { analyticsQuerySchema, firstIssue, MAX_CUSTOM_RANGE_DAYS } from "@/lib/validators";

// Date range controls for the analytics pages (link details and overview):
// the 7d / 30d / 90d buttons, a "Custom" From–To range, and the Day / Week /
// Month switch for the clicks chart. All days are Indian days (PRD 7.8), the
// same as the API.
//
// A "selection" is either { range: 7 } (a button) or { from, to } (custom),
// with days written "YYYY-MM-DD".

const PRESETS = [7, 30, 90];
const GROUPS = [
  { id: "day", label: "Day" },
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
];
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

// The query string the analytics routes understand (analyticsQuerySchema):
// { range: 30 } → "range=30", { from, to } → "from=…&to=…", plus group if given.
export function rangeQuery(selection, group) {
  const params = new URLSearchParams(
    selection.from ? { from: selection.from, to: selection.to } : { range: String(selection.range) },
  );
  if (group) params.set("group", group);
  return params.toString();
}

// "2026-11-06" → "6 Nov 2026". Split by hand: new Date("2026-11-06") is
// midnight UTC and could show the wrong day.
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function longDay(day) {
  const [year, month, date] = day.split("-");
  return `${Number(date)} ${MONTHS[Number(month) - 1]} ${year}`;
}

// Short text for card labels: "30d" or "custom range".
export function rangeLabel(selection) {
  return selection.from ? "custom range" : `${selection.range}d`;
}

// One button of a segmented control. `activeClass` keeps each page's colour.
function Segment({ pressed, onClick, activeClass, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      className={`rounded-md px-3 py-1 text-sm ${pressed ? activeClass : "text-zinc-600 hover:bg-zinc-100"}`}
    >
      {children}
    </button>
  );
}

// 7d / 30d / 90d / Custom, and the From–To boxes when Custom is open.
export function RangePicker({ selection, onChange, activeClass = "bg-orange-600 text-white" }) {
  // The From–To boxes while "Custom" is open, else null: { from, to, today }.
  // Today's date is read only when Custom is clicked, never while rendering
  // (Cache Components does not allow the current time during prerendering).
  const [custom, setCustom] = useState(null);
  const [error, setError] = useState("");
  const customOpen = custom !== null;

  function openCustom() {
    const today = istDay();
    // Start with the last 30 days (or the custom range already in use).
    setCustom({
      from: selection.from ?? istDay(new Date(Date.now() - 29 * ONE_DAY_MS)),
      to: selection.to ?? today,
      today,
    });
  }

  function applyCustom(event) {
    event.preventDefault();
    const { from, to } = custom;
    // Same rules as the server: real days, from <= to, at most 365 days.
    const parsed = analyticsQuerySchema.safeParse({ from, to });
    if (!parsed.success) {
      setError(firstIssue(parsed.error));
      return;
    }
    setError("");
    onChange({ from, to });
  }

  const inputClass =
    "rounded-lg border border-zinc-300 bg-white px-2 py-1 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100";

  return (
    <div className="flex flex-col items-end gap-2">
      <div role="group" aria-label="Date range" className="flex rounded-lg border border-zinc-200 bg-white p-0.5">
        {PRESETS.map((days) => (
          <Segment
            key={days}
            pressed={!customOpen && selection.range === days}
            activeClass={activeClass}
            onClick={() => {
              setCustom(null);
              setError("");
              onChange({ range: days });
            }}
          >
            {days}d
          </Segment>
        ))}
        <Segment pressed={customOpen} activeClass={activeClass} onClick={() => !customOpen && openCustom()}>
          Custom
        </Segment>
      </div>

      {customOpen && (
        <form onSubmit={applyCustom} noValidate className="flex flex-wrap items-center justify-end gap-2 text-sm">
          <label className="flex items-center gap-1.5 text-zinc-600">
            From
            <input
              type="date"
              value={custom.from}
              max={custom.today}
              onChange={(e) => setCustom({ ...custom, from: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="flex items-center gap-1.5 text-zinc-600">
            To
            <input
              type="date"
              value={custom.to}
              max={custom.today}
              onChange={(e) => setCustom({ ...custom, to: e.target.value })}
              className={inputClass}
            />
          </label>
          <button
            type="submit"
            className="rounded-lg border border-zinc-200 bg-white px-3 py-1 text-sm font-medium hover:bg-zinc-50"
          >
            Apply
          </button>
          <span className="w-full text-right text-xs text-zinc-500">
            India time, up to {MAX_CUSTOM_RANGE_DAYS} days
          </span>
          {error && (
            <p role="alert" className="w-full text-right text-xs text-red-600">
              {error}
            </p>
          )}
        </form>
      )}
    </div>
  );
}

// Day / Week / Month switch for the clicks chart.
export function GroupPicker({ group, onChange, activeClass = "bg-orange-600 text-white" }) {
  return (
    <div role="group" aria-label="Group clicks by" className="flex rounded-lg border border-zinc-200 bg-white p-0.5">
      {GROUPS.map(({ id, label }) => (
        <Segment key={id} pressed={group === id} activeClass={activeClass} onClick={() => onChange(id)}>
          {label}
        </Segment>
      ))}
    </div>
  );
}
