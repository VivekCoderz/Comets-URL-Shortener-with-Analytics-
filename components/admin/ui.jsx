// Small pieces shared by the sections of the admin page.

export const box = "rounded-2xl border border-zinc-200 bg-white shadow-sm";

const numberFormat = new Intl.NumberFormat("en-IN");
export const number = (value) => numberFormat.format(value);

const timeFormat = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});
export const when = (date) => (date ? timeFormat.format(new Date(date)) : "—");

const clockFormat = new Intl.DateTimeFormat("en-IN", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  timeZone: "Asia/Kolkata",
});
export const clock = (date) => clockFormat.format(new Date(date));

// "IN" → "India". Our host only sends the two-letter code.
const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
export function countryName(code) {
  if (!/^[A-Z]{2}$/.test(code ?? "")) return "Unknown country";
  try {
    return regionNames.of(code);
  } catch {
    return code;
  }
}
export const placeName = ({ city, country }) => (city ? `${city}, ${countryName(country)}` : countryName(country));

// Names for page addresses, so nobody has to read "/dashboard/links/[id]".
const PAGE_NAMES = {
  "/": "Homepage",
  "/other": "Other page",
  "/login": "Log in",
  "/signup": "Sign up",
  "/dashboard": "Dashboard",
  "/dashboard/links": "My links",
  "/dashboard/links/[id]": "One link's analytics",
  "/dashboard/links/bulk": "Bulk shortener",
  "/dashboard/api-keys": "API keys",
  "/dashboard/billing": "Plan & billing",
  "/dashboard/domains": "Custom domains",
  "/dashboard/emails": "Email alerts",
  "/dashboard/guardian": "Link Guardian",
  "/dashboard/activity": "Activity",
  "/dashboard/admin": "Admin",
  "/docs": "API docs",
};
export const pageName = (path) => PAGE_NAMES[path] ?? path;

export function StatCard({ label, value, note }) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4">
      <p className="text-xs text-zinc-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{typeof value === "number" ? number(value) : value}</p>
      {note && <p className="mt-0.5 text-xs text-zinc-500">{note}</p>}
    </div>
  );
}

export function Section({ title, note, action, children }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{title}</h2>
          {note && <p className="text-sm text-zinc-500">{note}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

// A list with a thin bar behind the numbers: longest first, every number shown.
//   rows  [{ key?, label, count, note? }]
export function BarList({ title, rows, empty = "Nothing yet." }) {
  const max = Math.max(1, ...rows.map((row) => row.count));
  return (
    <div className={`${box} min-w-0 p-4`}>
      <h3 className="text-sm font-semibold">{title}</h3>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-zinc-500">{empty}</p>
      ) : (
        <ol className="mt-3 flex flex-col gap-2.5">
          {rows.map((row) => (
            <li key={row.key ?? row.label} className="text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate text-zinc-700" title={row.label}>{row.label}</span>
                <span className="shrink-0 text-right tabular-nums">
                  {row.note && <span className="mr-2 text-xs text-zinc-500">{row.note}</span>}
                  <span className="font-medium">{number(row.count)}</span>
                </span>
              </div>
              <div aria-hidden="true" className="mt-1 h-1.5 rounded-full bg-zinc-100">
                <div className="h-full rounded-full bg-orange-500" style={{ width: `${(row.count / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
