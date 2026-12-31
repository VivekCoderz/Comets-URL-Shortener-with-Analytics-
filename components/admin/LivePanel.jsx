"use client";

import { useState } from "react";
import { box, clock, number, pageName, placeName, Section, when } from "@/components/admin/ui";
import { useLive } from "@/components/admin/useLive";
import { AUDIT_LABELS, describeAudit } from "@/lib/auditLabels";

// "Live now" on the admin page: how many people are on the site, who they are,
// and what is happening, from GET /api/admin/live (lib/adminTraffic.js).

const LIVE_MS = 5000;

// The user's Activity page says "Created your account"; here it's someone else.
export const ADMIN_LABELS = { ...AUDIT_LABELS, signup: ["🎉", "Signed up"] };

const ACTIONS = {
  url_shortened: ["✂️", "Shortened a link"],
  qr_download: ["🔳", "Downloaded a QR code"],
  link_copied: ["📋", "Copied a short link"],
  upgrade_cta_click: ["⭐", "Pressed a plan button"],
};

// [icon, what happened, extra] for one line of the feed.
function describe(entry) {
  if (entry.kind === "view") return ["👀", `Opened ${pageName(entry.path)}`, ""];
  if (entry.kind === "action") {
    const [icon, label] = ACTIONS[entry.action] ?? ["•", entry.action];
    return [icon, label, entry.detail ?? ""];
  }
  if (entry.kind === "click") {
    const link = `${entry.domain ? `${entry.domain}/` : "/"}${entry.code}`;
    return entry.qr ? ["📱", `Scanned the QR code of ${link}`, ""] : ["🔗", `Clicked ${link}`, ""];
  }
  const [icon, label] = ADMIN_LABELS[entry.action] ?? ["•", entry.action];
  return [icon, label, describeAudit(entry)];
}

function Feed({ entries, showWho = true, time = clock }) {
  return (
    <ol className="divide-y divide-zinc-100">
      {entries.map((entry) => {
        const [icon, label, extra] = describe(entry);
        return (
          <li key={entry.id} className="flex gap-3 px-4 py-2.5 text-sm">
            <span aria-hidden="true" className="w-5 shrink-0 text-center">{icon}</span>
            <div className="min-w-0 flex-1">
              <p className="break-words">
                {showWho && <span className="text-zinc-500">{entry.who} · </span>}
                <span className="font-medium">{label}</span>
                {extra && <span className="text-zinc-500"> · {extra}</span>}
              </p>
              {entry.source && (
                <p className="text-xs text-zinc-500">
                  {placeName(entry)} · from {entry.source}
                </p>
              )}
            </div>
            <time dateTime={entry.at} className="shrink-0 text-xs whitespace-nowrap text-zinc-500">{time(entry.at)}</time>
          </li>
        );
      })}
    </ol>
  );
}

function minutesSince(start, now) {
  const minutes = Math.floor((new Date(now) - new Date(start)) / 60_000);
  return minutes < 1 ? "just now" : `${number(minutes)} min`;
}

export default function LivePanel() {
  const { data, error } = useLive("/api/admin/live", LIVE_MS);
  const [openVisit, setOpenVisit] = useState(null);
  const live = data?.live;

  if (!live) {
    return (
      <Section title="Live now">
        <p className={`${box} px-5 py-8 text-center text-sm text-zinc-500`}>{error || "Loading…"}</p>
      </Section>
    );
  }

  return (
    <Section title="Live now" note="People with a CometURL page in front of them. Updates every 5 seconds. Visitors who pressed Reject in the cookie bar are not shown. Locations are approximate (from IP; ISPs may show a nearby city).">
      <div className="grid gap-3 lg:grid-cols-3">
        <div className="flex flex-col justify-between gap-6 rounded-2xl bg-[#050B2B] p-6 text-white">
          <p className="flex items-center gap-2 text-sm font-medium">
            <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${error ? "bg-amber-400" : "animate-pulse bg-emerald-400 motion-reduce:animate-none"}`} />
            {error ? "Reconnecting…" : "Live"}
          </p>
          <div>
            <p className="text-6xl font-semibold">{number(live.count)}</p>
            <p className="mt-1 text-sm text-zinc-300">{live.count === 1 ? "person" : "people"} on the site now</p>
          </div>
          <p className="text-sm text-zinc-300">
            {number(live.members)} logged in · {number(live.guests)} guests
            <br />
            {number(live.lastHalfHour)} in the last 30 minutes
            {live.team > 0 && (
              <>
                <br />
                Plus {number(live.team)} from our team (not counted)
              </>
            )}
          </p>
        </div>

        {/* A fixed height with its own scroll, so new lines never move the page. */}
        <div className={`${box} overflow-hidden lg:col-span-2`}>
          <h3 className="border-b border-zinc-100 px-4 py-3 text-sm font-semibold">What is happening</h3>
          <div className="h-72 overflow-y-auto" tabIndex={0} role="region" aria-label="What is happening">
            {live.feed.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-zinc-500">Nothing yet.</p>
            ) : (
              <Feed entries={live.feed} time={(at) => (new Date(live.generatedAt) - new Date(at) < 12 * 60 * 60 * 1000 ? clock(at) : when(at))} />
            )}
          </div>
        </div>
      </div>

      <div className={`${box} overflow-hidden`}>
        <h3 className="border-b border-zinc-100 px-4 py-3 text-sm font-semibold">Who is here</h3>
        {live.visitors.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-zinc-500">Nobody right now.</p>
        ) : (
          <ul className="max-h-[28rem] divide-y divide-zinc-100 overflow-y-auto">
            {live.visitors.map((visitor) => (
              <li key={visitor.visitId}>
                <button
                  type="button"
                  aria-expanded={openVisit === visitor.visitId}
                  onClick={() => setOpenVisit((open) => (open === visitor.visitId ? null : visitor.visitId))}
                  className="grid w-full gap-x-4 gap-y-1 px-4 py-3 text-left text-sm hover:bg-zinc-50 focus-visible:bg-zinc-50 sm:grid-cols-2 lg:grid-cols-4"
                >
                  <span className="min-w-0 truncate font-medium" title={visitor.name}>
                    {visitor.name}
                    {visitor.team && <span className="ml-2 rounded bg-zinc-100 px-1.5 text-xs font-normal text-zinc-600">team, not counted</span>}
                    {visitor.open > 1 && <span className="ml-2 rounded bg-emerald-50 px-1.5 text-xs font-normal text-emerald-700">{number(visitor.open)} pages open</span>}
                    {visitor.plan && visitor.plan !== "free" && <span className="ml-2 rounded bg-orange-50 px-1.5 text-xs font-normal text-orange-700 capitalize">{visitor.plan}</span>}
                  </span>
                  <span className="min-w-0 truncate text-zinc-700" title={visitor.path}>On {pageName(visitor.path)}</span>
                  <span className="min-w-0 truncate text-zinc-500">
                    {placeName(visitor)} · {visitor.device}
                    {visitor.browser && `, ${visitor.browser}`}
                  </span>
                  <span className="min-w-0 truncate text-zinc-500">
                    From {visitor.source}
                    {visitor.campaign && ` (${visitor.campaign})`} · {number(visitor.pages)} {visitor.pages === 1 ? "page" : "pages"} · {minutesSince(visitor.startedAt, live.generatedAt)}
                  </span>
                </button>
                {openVisit === visitor.visitId && <Journey visitId={visitor.visitId} />}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Section>
  );
}

// Everything one visitor did, opened by pressing their row.
function Journey({ visitId }) {
  const { data, error, missing } = useLive(`/api/admin/live?visit=${encodeURIComponent(visitId)}`, LIVE_MS);
  const journey = data?.journey;
  if (!journey) {
    return <p className="bg-zinc-50 px-4 py-4 text-sm text-zinc-500">{missing ? "This visit is no longer saved." : error || "Loading…"}</p>;
  }
  return (
    <div className="bg-zinc-50">
      <p className="px-4 pt-3 text-xs text-zinc-500">
        {journey.joined ? `Account since ${when(journey.joined)}. ` : "Not logged in. "}
        {[journey.os, journey.browser].filter(Boolean).join(", ")}. Newest first.
      </p>
      <div className="max-h-72 overflow-y-auto" tabIndex={0} role="region" aria-label={`What ${journey.name} did`}>
        <Feed entries={journey.steps} showWho={false} time={when} />
      </div>
    </div>
  );
}
