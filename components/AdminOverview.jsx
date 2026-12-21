"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AUDIT_LABELS, describeAudit } from "@/lib/auditLabels";

// The admin page (/dashboard/admin): sign-ups, logins, links, clicks and
// recent activity across the whole site, from GET /api/admin/overview
// (lib/admin.js). Only data the app already saves; no visitor tracking.

const numberFormat = new Intl.NumberFormat("en-IN");
const timeFormat = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});
const dayFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

// The user's Activity page says "Created your account"; here it's someone else.
const ADMIN_LABELS = { ...AUDIT_LABELS, signup: ["🎉", "Signed up"] };

const box = "rounded-2xl border border-zinc-200 bg-white shadow-sm";

function StatCard({ label, value, note }) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4">
      <p className="text-xs text-zinc-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{numberFormat.format(value)}</p>
      {note && <p className="mt-0.5 text-xs text-zinc-500">{note}</p>}
    </div>
  );
}

function Section({ title, note, children }) {
  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        {note && <p className="text-sm text-zinc-500">{note}</p>}
      </div>
      {children}
    </section>
  );
}

function when(date) {
  return date ? timeFormat.format(new Date(date)) : "—";
}

export default function AdminOverview() {
  // undefined = loading, null = not an admin (404), else the overview
  const [data, setData] = useState(undefined);
  const [error, setError] = useState("");
  // "Refresh" bumps `version`; the effect below loads again. Loading is shown
  // until the answer for the newest version has arrived.
  const [version, setVersion] = useState(0);
  const [loadedVersion, setLoadedVersion] = useState(-1);
  const loading = loadedVersion !== version;

  useEffect(() => {
    let ignore = false;
    fetch("/api/admin/overview", { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 404) return null;
        const body = await res.json().catch(() => null);
        if (!res.ok) throw new Error(body?.error?.message ?? "Could not load the numbers.");
        return body.overview;
      })
      .then((overview) => {
        if (ignore) return;
        setData(overview);
        setError("");
      })
      .catch((err) => !ignore && setError(err.message))
      .finally(() => !ignore && setLoadedVersion(version));
    return () => {
      ignore = true;
    };
  }, [version]);

  if (data === null) {
    return (
      <div className={`${box} max-w-xl px-5 py-8 text-center`}>
        <h1 className="text-xl font-semibold">Page not found</h1>
        <p className="mt-2 text-sm text-zinc-500">
          <Link href="/dashboard" className="text-orange-600 hover:underline">Back to your dashboard</Link>
        </p>
      </div>
    );
  }

  const { users, links, clicks } = data ?? {};

  return (
    <div className="flex max-w-6xl flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Admin</h1>
          <p className="text-sm text-zinc-500">
            The whole site at a glance. India time.{" "}
            {data && <>Updated {when(data.generatedAt)}.</>}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setVersion((v) => v + 1)}
          disabled={loading}
          className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium hover:bg-zinc-50 disabled:opacity-50"
        >
          {loading ? "Loading…" : "Refresh"}
        </button>
      </header>

      {error && (
        <p role="alert" className={`${box} px-5 py-4 text-sm text-red-600`}>
          {error}
        </p>
      )}
      {!data && !error && <p className={`${box} px-5 py-8 text-center text-sm text-zinc-500`}>Loading…</p>}

      {data && (
        <>
          <Section title="Accounts">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <StatCard label="All accounts" value={users.total} note={`${numberFormat.format(users.today)} today`} />
              <StatCard label="New, last 7 days" value={users.last7Days} note={`${numberFormat.format(users.last30Days)} in 30 days`} />
              <StatCard label="Logged in, last 7 days" value={users.loggedInLast7Days} note={`${numberFormat.format(users.withGoogle)} use Google`} />
              <StatCard
                label="On Pro or Business"
                value={users.byPlan.pro + users.byPlan.business}
                note={`Pro ${numberFormat.format(users.byPlan.pro)} · Business ${numberFormat.format(users.byPlan.business)}`}
              />
            </div>
          </Section>

          <Section title="Links and clicks" note="Clicks without bots and page refreshes, like the link analytics.">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <StatCard label="Short links" value={links.total} note={`${numberFormat.format(links.today)} today`} />
              <StatCard
                label="New links, last 7 days"
                value={links.last7Days}
                note={`Guest ${numberFormat.format(links.byWay.guest)} · Dashboard ${numberFormat.format(links.byWay.dashboard)} · API ${numberFormat.format(links.byWay.api)} (all time)`}
              />
              <StatCard label="Clicks, last 7 days" value={clicks.last7Days} note={`${numberFormat.format(clicks.today)} today · ${numberFormat.format(clicks.qrLast7Days)} QR scans`} />
              <StatCard label="Open abuse reports" value={data.openReports} note={`${numberFormat.format(clicks.allTime)} clicks all time`} />
            </div>
          </Section>

          <Section title="Per day" note="The last 14 days.">
            <div className={`${box} overflow-x-auto`}>
              <table className="w-full text-sm">
                <thead className="bg-zinc-50 text-left text-xs text-zinc-500">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-medium">Day</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-medium">Sign-ups</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-medium">Clicks</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-medium">Unique</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-medium">QR scans</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {[...data.perDay].reverse().map((row) => (
                    <tr key={row.day}>
                      <td className="px-4 py-2">{dayFormat.format(new Date(`${row.day}T00:00:00Z`))}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{numberFormat.format(row.signups)}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{numberFormat.format(row.clicks)}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{numberFormat.format(row.unique)}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{numberFormat.format(row.qr)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          <Section title="Recent activity" note="Who signed up, logged in, logged out or changed something. Kept 90 days.">
            {data.recentActivity.length === 0 ? (
              <p className={`${box} px-5 py-8 text-center text-sm text-zinc-500`}>No activity yet.</p>
            ) : (
              <ol className={`${box} divide-y divide-zinc-100 overflow-hidden`}>
                {data.recentActivity.map((entry, index) => {
                  const [icon, label] = ADMIN_LABELS[entry.action] ?? ["•", entry.action];
                  return (
                    <li
                      key={`${entry.at}-${index}`}
                      className={`flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3 text-sm ${entry.action === "login_failed" ? "bg-amber-50/60" : ""}`}
                    >
                      <span aria-hidden="true" className="w-6 text-center">{icon}</span>
                      <span className="max-w-56 truncate text-zinc-700" title={entry.email}>{entry.email}</span>
                      <span className="font-medium">{label}</span>
                      <span className="min-w-0 flex-1 truncate font-mono text-xs text-zinc-500">{describeAudit(entry)}</span>
                      <time dateTime={entry.at} className="w-28 text-right text-xs whitespace-nowrap text-zinc-400">
                        {when(entry.at)}
                      </time>
                    </li>
                  );
                })}
              </ol>
            )}
          </Section>

          <Section title="Newest accounts" note="The last 25 sign-ups.">
            <div className={`${box} overflow-x-auto`}>
              <table className="w-full text-sm">
                <thead className="bg-zinc-50 text-left text-xs text-zinc-500">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-medium">Email</th>
                    <th scope="col" className="px-4 py-2.5 font-medium">Plan</th>
                    <th scope="col" className="px-4 py-2.5 font-medium">Sign-in</th>
                    <th scope="col" className="px-4 py-2.5 font-medium">Joined</th>
                    <th scope="col" className="px-4 py-2.5 font-medium">Last login</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-medium">Links</th>
                    <th scope="col" className="px-4 py-2.5 text-right font-medium">Clicks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {data.newestUsers.map((user) => (
                    <tr key={user.email}>
                      <td className="max-w-64 truncate px-4 py-2" title={user.email}>
                        {user.email}
                        {user.status === "blocked" && <span className="ml-2 rounded bg-red-50 px-1.5 text-xs text-red-600">blocked</span>}
                      </td>
                      <td className="px-4 py-2 capitalize">{user.plan}</td>
                      <td className="px-4 py-2">{user.google ? "Google" : "Password"}</td>
                      <td className="px-4 py-2 whitespace-nowrap">{when(user.createdAt)}</td>
                      <td className="px-4 py-2 whitespace-nowrap">{when(user.lastLoginAt)}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{numberFormat.format(user.links)}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{numberFormat.format(user.clicks)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          <Section title="Top links" note="Most clicks in the last 7 days.">
            {data.topLinks.length === 0 ? (
              <p className={`${box} px-5 py-8 text-center text-sm text-zinc-500`}>No clicks in the last 7 days.</p>
            ) : (
              <ol className={`${box} divide-y divide-zinc-100 overflow-hidden`}>
                {data.topLinks.map((link, index) => (
                  <li key={`${link.code}-${index}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3 text-sm">
                    <span className="w-6 text-right text-xs text-zinc-400">{index + 1}</span>
                    <span className="font-mono">
                      {link.domain ? `${link.domain}/` : "/"}
                      {link.code}
                    </span>
                    {link.deleted && <span className="rounded bg-zinc-100 px-1.5 text-xs text-zinc-500">deleted</span>}
                    <span className="min-w-0 flex-1 truncate text-zinc-500">{link.owner}</span>
                    <span className="tabular-nums font-medium">{numberFormat.format(link.clicksLast7Days)}</span>
                  </li>
                ))}
              </ol>
            )}
          </Section>
        </>
      )}
    </div>
  );
}
