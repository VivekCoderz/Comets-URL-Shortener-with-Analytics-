// Dates in India time (board task CMT-27, PRD rule 7.8).
//
// All "per day" numbers (clicks per day, unique clicks, the 50-links-a-day
// limit) use the Indian day, not the server's day. Vercel servers run in UTC,
// so a click at 1:00 AM in India would otherwise land on the previous day.

// India is UTC+5:30 all year (no daylight saving), so a fixed offset is enough.
const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

// "YYYY-MM-DD" of the Indian day for a moment in time.
// istDay(new Date("2026-11-11T18:30:00Z")) → "2026-11-12" (it is midnight in India).
export function istDay(date = new Date()) {
  return new Date(date.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

// The moment the current Indian day began (midnight in India), as a Date.
// istDayStart(new Date("2026-11-16T10:00:00Z")) → 2026-11-15T18:30:00Z.
// Used to count "links created today" for the daily limit (CMT-44).
export function istDayStart(date = new Date()) {
  return new Date(`${istDay(date)}T00:00:00+05:30`);
}

// Seconds from `date` until the next Indian midnight. Used to make a
// "per day" Redis key expire exactly when the Indian day ends.
export function secondsUntilIstMidnight(date = new Date()) {
  const msIntoIstDay = (date.getTime() + IST_OFFSET_MS) % (24 * 60 * 60 * 1000);
  return Math.ceil((24 * 60 * 60 * 1000 - msIntoIstDay) / 1000);
}

// ---- Plain "YYYY-MM-DD" day strings (custom analytics ranges) ----------------
// These strings are already Indian days (see istDay above), so the maths below
// works on the calendar date only. We read them as UTC midnight just to count
// and step days; no timezone is involved any more.

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function dayToMs(day) {
  return Date.parse(`${day}T00:00:00Z`);
}

function msToDay(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

// true for a real calendar day: "2026-02-28" yes, "2026-02-30" or "2026-2-1" no.
export function isCalendarDay(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const ms = dayToMs(value);
  return !Number.isNaN(ms) && msToDay(ms) === value;
}

// Number of days from `from` to `to`, both included: ("2026-11-01", "2026-11-03") → 3.
export function dayCount(from, to) {
  return Math.round((dayToMs(to) - dayToMs(from)) / ONE_DAY_MS) + 1;
}

// Every day from `from` to `to`, both included, oldest first.
// istDaysBetween("2026-11-30", "2026-12-02") → ["2026-11-30", "2026-12-01", "2026-12-02"]
export function istDaysBetween(from, to) {
  const start = dayToMs(from);
  return Array.from({ length: dayCount(from, to) }, (_, i) => msToDay(start + i * ONE_DAY_MS));
}

// The Monday on or before `day` (weeks start on Monday, like the Indian calendar).
// weekStart("2026-12-06") → "2026-11-30" (6 Dec 2026 is a Sunday).
export function weekStart(day) {
  const ms = dayToMs(day);
  // getUTCDay(): 0 = Sunday … 6 = Saturday. Days since Monday: Sunday → 6, Monday → 0.
  const sinceMonday = (new Date(ms).getUTCDay() + 6) % 7;
  return msToDay(ms - sinceMonday * ONE_DAY_MS);
}
