"use client";

import Link from "next/link";
import LivePanel, { ADMIN_LABELS } from "@/components/admin/LivePanel";
import TrafficPanel from "@/components/admin/TrafficPanel";
import { box, number, Section, StatCard, when } from "@/components/admin/ui";
import { useLive } from "@/components/admin/useLive";
import { describeAudit } from "@/lib/auditLabels";

// The admin page (/dashboard/admin). Every part loads itself again and again
// (components/admin/useLive.js), so nothing needs a reload:
//   Live now    LivePanel     who is on the site, every 5 seconds
//   Visitors    TrafficPanel  sources, countries, services, every 15 seconds
//   the rest    this file     sign-ups, links, clicks and activity across the
//                             whole site, from GET /api/admin/overview (lib/admin.js)

const OVERVIEW_MS = 15_000;
const dayFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

export default function AdminOverview() {
  const { data: body, error, missing } = useLive("/api/admin/overview", OVERVIEW_MS);
  const data = body?.overview;

  if (missing) {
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
            The whole site at a glance. India time. Everything here updates by itself, no reload needed.
          </p>
        </div>
      </header>

      {error && (
        <p role="alert" className={`${box} px-5 py-4 text-sm text-red-600`}>
          {error}
        </p>
      )}
      {!data && !error && <p className={`${box} px-5 py-8 text-center text-sm text-zinc-500`}>Loading…</p>}

      {data && (
        <>
          <LivePanel />
          <TrafficPanel />

          <Section title="Accounts">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <StatCard label="All accounts" value={users.total} note={`${number(users.today)} today`} />
              <StatCard label="New, last 7 days" value={users.last7Days} note={`${number(users.last30Days)} in 30 days`} />
              <StatCard label="Logged in, last 7 days" value={users.loggedInLast7Days} note={`${number(users.withGoogle)} use Google`} />
              <StatCard
                label="On Pro or Business"
                value={users.byPlan.pro + users.byPlan.business}
                note={`Pro ${number(users.byPlan.pro)} · Business ${number(users.byPlan.business)}`}
              />
            </div>
          </Section>

          <Section title="Links and clicks" note="Clicks without bots and page refreshes, like the link analytics.">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <StatCard label="Short links" value={links.total} note={`${number(links.today)} today`} />
              <StatCard
                label="New links, last 7 days"
                value={links.last7Days}
                note={`Guest ${number(links.byWay.guest)} · Dashboard ${number(links.byWay.dashboard)} · API ${number(links.byWay.api)} (all time)`}
              />
              <StatCard label="Clicks, last 7 days" value={clicks.last7Days} note={`${number(clicks.today)} today · ${number(clicks.qrLast7Days)} QR scans`} />
              <StatCard label="Open abuse reports" value={data.openReports} note={`${number(clicks.allTime)} clicks all time`} />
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
                      <td className="px-4 py-2 text-right tabular-nums">{number(row.signups)}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{number(row.clicks)}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{number(row.unique)}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{number(row.qr)}</td>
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
                      <td className="px-4 py-2 text-right tabular-nums">{number(user.links)}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{number(user.clicks)}</td>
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
                    <span className="tabular-nums font-medium">{number(link.clicksLast7Days)}</span>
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
