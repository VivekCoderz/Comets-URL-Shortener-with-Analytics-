"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

// "2026-11-06" → "6 Nov". We split the string instead of using new Date(),
// because new Date("2026-11-06") is midnight UTC and could show the wrong day.
function shortDay(day) {
  const [, month, date] = day.split("-");
  return `${Number(date)} ${MONTHS[Number(month) - 1]}`;
}

// "2026-11-06" → "Nov 2026"
function shortMonth(day) {
  const [year, month] = day.split("-");
  return `${MONTHS[Number(month) - 1]} ${year}`;
}

// Axis label of one point: the day, the Monday a week starts on, or the month.
function tickLabel(start, group) {
  return group === "month" ? shortMonth(start) : shortDay(start);
}

// Tooltip title. Weeks and months show the exact days they add up, which
// can be fewer than 7 / a full month at the edges of the chosen range:
// "Week: 30 Nov – 6 Dec", "Month: 25 Nov – 30 Nov".
function tooltipLabel(point, group) {
  if (!point) return "";
  if (group === "day") return shortDay(point.start);
  const days = point.start === point.end ? shortDay(point.start) : `${shortDay(point.start)} – ${shortDay(point.end)}`;
  return `${group === "week" ? "Week" : "Month"}: ${days}`;
}

// Clicks line chart on the link details page (Screen 08) and the overview.
// `data` = the `series` list from the analytics APIs:
// [{ start: "2026-11-06", end: "2026-11-06", clicks: 3 }, …], one point per
// day, week (Monday to Sunday) or month, depending on `group`; 0 if no clicks.
export default function DailyChart({ data, group = "day" }) {
  return (
    // `responsive` makes the chart resize with this div (Recharts 3). It still
    // needs a size to fill: without width/height 100% it renders 0 px tall.
    <div className="h-64 w-full">
      <LineChart
        responsive
        style={{ width: "100%", height: "100%" }}
        data={data}
        margin={{ top: 8, right: 12, bottom: 0, left: -20 }}
      >
        <CartesianGrid stroke="#e4e4e7" vertical={false} />
        <XAxis
          dataKey="start"
          tickFormatter={(start) => tickLabel(start, group)}
          tick={{ fontSize: 12 }}
          minTickGap={16}
        />
        {/* Clicks are whole numbers, so no "0.5" ticks. */}
        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
        <Tooltip
          labelFormatter={(_label, payload) => tooltipLabel(payload?.[0]?.payload, group)}
          formatter={(value) => [value, "Clicks"]}
        />
        <Line
          type="monotone"
          dataKey="clicks"
          stroke="#FF7900"
          strokeWidth={2}
          dot={data.length <= 30}
        />
      </LineChart>
    </div>
  );
}
