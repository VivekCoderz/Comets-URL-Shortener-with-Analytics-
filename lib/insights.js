// Insights from a user's real click counts: no AI and no made-up numbers.
// Pure functions (numbers in, numbers out), so every one is unit-tested.
// The route app/api/analytics/insights/route.js feeds them DailyStat days and
// clicks per Indian hour; the AI Copilot reads the same results.
//
//   weekOverWeek  last 7 days vs the 7 before
//   forecast      next 7 days from a straight-line trend of the last 28 days
//                 (least squares). Shown as an estimate, with the range it
//                 usually misses by, and only when there is enough history.
//   spikes        days far above normal (z-score ≥ 2.5 and at least 5 clicks)
//   peakHour      the busiest Indian hour, from raw clicks
//   bestWeekday   the busiest day of the week

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const sum = (values) => values.reduce((total, value) => total + value, 0);
const round1 = (value) => Math.round(value * 10) / 10;

// daily: [{ day: "YYYY-MM-DD", clicks }], oldest first, every day present.
export function weekOverWeek(daily) {
  const counts = daily.map((d) => d.clicks);
  const current = sum(counts.slice(-7));
  const previous = sum(counts.slice(-14, -7));
  // No clicks last week: a percentage would be "infinite", so leave it out.
  const changePct = previous > 0 ? round1(((current - previous) / previous) * 100) : null;
  return { current, previous, changePct };
}

// Least-squares line through the points (x = 0, 1, 2…).
export function linearTrend(values) {
  const n = values.length;
  const meanX = (n - 1) / 2;
  const meanY = sum(values) / n;
  let top = 0;
  let bottom = 0;
  values.forEach((y, x) => {
    top += (x - meanX) * (y - meanY);
    bottom += (x - meanX) ** 2;
  });
  const slope = bottom === 0 ? 0 : top / bottom;
  return { slope, intercept: meanY - slope * meanX };
}

// → { next7, low, high, perDaySlope, basedOnDays } or null when there isn't
// enough data (fewer than 14 days, or fewer than 7 days with any clicks).
export function forecastNext7(daily) {
  const values = daily.slice(-28).map((d) => d.clicks);
  if (values.length < 14 || values.filter((v) => v > 0).length < 7) return null;

  const { slope, intercept } = linearTrend(values);
  const predict = (x) => Math.max(0, intercept + slope * x);
  const next7 = sum(Array.from({ length: 7 }, (_, i) => predict(values.length + i)));

  // How far the line usually is from the real days (standard error), × √7 for a week.
  const residuals = values.map((y, x) => y - (intercept + slope * x));
  const error = Math.sqrt(sum(residuals.map((r) => r * r)) / Math.max(1, values.length - 2)) * Math.sqrt(7);

  return {
    next7: Math.round(next7),
    low: Math.max(0, Math.round(next7 - 1.96 * error)),
    high: Math.round(next7 + 1.96 * error),
    perDaySlope: round1(slope),
    basedOnDays: values.length,
  };
}

// Days far above the usual level: → [{ day, clicks, usual }] (biggest first, max 3)
export function findSpikes(daily, { minClicks = 5, threshold = 2.5 } = {}) {
  const window = daily.slice(-28);
  const spikes = [];
  window.forEach((point, index) => {
    // Compare with the other days, so a spike doesn't raise its own bar.
    const others = window.filter((_, i) => i !== index).map((d) => d.clicks);
    const mean = sum(others) / others.length;
    const sd = Math.sqrt(sum(others.map((v) => (v - mean) ** 2)) / others.length);
    const z = sd === 0 ? (point.clicks > mean ? Infinity : 0) : (point.clicks - mean) / sd;
    if (point.clicks >= minClicks && z >= threshold) spikes.push({ day: point.day, clicks: point.clicks, usual: round1(mean) });
  });
  return spikes.sort((a, b) => b.clicks - a.clicks).slice(0, 3);
}

// hours: 24 numbers, clicks per Indian hour 0–23. → { hour, clicks, share } or null
export function peakHour(hours) {
  const total = sum(hours);
  if (total === 0) return null;
  const hour = hours.indexOf(Math.max(...hours));
  return { hour, clicks: hours[hour], share: round1((hours[hour] / total) * 100) };
}

// → { weekday: "Saturday", average } or null. Averages, because a 30-day range
// can hold 5 Saturdays and only 4 Mondays.
export function bestWeekday(daily) {
  const totals = Array(7).fill(0);
  const counts = Array(7).fill(0);
  for (const { day, clicks } of daily) {
    const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
    totals[weekday] += clicks;
    counts[weekday] += 1;
  }
  const averages = totals.map((t, i) => (counts[i] ? t / counts[i] : 0));
  const best = averages.indexOf(Math.max(...averages));
  return averages[best] > 0 ? { weekday: WEEKDAYS[best], average: round1(averages[best]) } : null;
}

// "18:00–19:00"
export function hourLabel(hour) {
  const pad = (h) => String(h % 24).padStart(2, "0");
  return `${pad(hour)}:00–${pad(hour + 1)}:00`;
}

// Everything above plus plain-English cards for the dashboard.
//   daily  last 56 days (oldest first), hours  24 numbers,
//   movers [{ code, current, previous }] per-link last 7 vs previous 7 days
export function buildInsights({ daily, hours, movers = [] }) {
  const week = weekOverWeek(daily);
  const forecast = forecastNext7(daily);
  const spikes = findSpikes(daily);
  const peak = peakHour(hours);
  const weekday = bestWeekday(daily.slice(-28));

  const cards = [];
  if (week.changePct !== null) {
    const up = week.changePct >= 0;
    cards.push({
      id: "trend",
      tone: up ? "good" : "warn",
      title: `Clicks ${up ? "up" : "down"} ${Math.abs(week.changePct)}% this week`,
      text: `${week.current} clicks in the last 7 days, against ${week.previous} the week before.`,
    });
  } else if (week.current > 0) {
    cards.push({ id: "trend", tone: "good", title: "Your first busy week", text: `${week.current} clicks in the last 7 days.` });
  }
  if (forecast) {
    cards.push({
      id: "forecast",
      tone: "info",
      title: `About ${forecast.next7} clicks expected next week`,
      text: `Estimate from the trend of the last ${forecast.basedOnDays} days (likely between ${forecast.low} and ${forecast.high}). It is a projection, not a promise.`,
    });
  }
  if (peak) {
    cards.push({
      id: "peak",
      tone: "info",
      title: `Best time to share: ${hourLabel(peak.hour)} IST`,
      text: `${peak.share}% of your clicks in the last 30 days came in this hour${weekday ? `, and ${weekday.weekday} is your busiest day` : ""}.`,
    });
  }
  for (const spike of spikes.slice(0, 1)) {
    cards.push({
      id: "spike",
      tone: "good",
      title: `Spike on ${spike.day}`,
      text: `${spike.clicks} clicks that day, when ${spike.usual} is usual. Whatever you shared then worked.`,
    });
  }
  const rising = movers
    .filter((m) => m.current >= 5 && m.current > m.previous * 1.5)
    .sort((a, b) => b.current - b.previous - (a.current - a.previous))[0];
  if (rising) {
    cards.push({
      id: "mover",
      tone: "good",
      title: `/${rising.code} is taking off`,
      text: `${rising.current} clicks this week, up from ${rising.previous}.`,
    });
  }

  return { week, forecast, spikes, peakHour: peak, bestWeekday: weekday, cards };
}
