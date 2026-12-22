"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { healthLabel } from "@/components/LinkHealthCheck";
import { RISK_STYLES, RiskBadge, RiskMeter } from "@/components/RiskBadge";

// /dashboard/guardian: Link Guardian. How safe are my links' destinations,
// and has anyone reported one? Data: GET /api/guardian (own links only).

const dateFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const REASON_LABELS = { phishing: "Phishing", malware: "Malware", spam: "Spam", scam: "Scam", other: "Other" };

export default function GuardianPage() {
  const [state, setState] = useState({ status: "loading" });
  const [version, setVersion] = useState(0);
  const [scan, setScan] = useState({ busy: false, message: "" });

  useEffect(() => {
    let ignore = false;
    fetch("/api/guardian")
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!res.ok) throw new Error(body?.error?.message ?? "Could not load Link Guardian.");
        return body;
      })
      .then((data) => !ignore && setState({ status: "ready", data }))
      .catch((error) => !ignore && setState({ status: "error", error: error.message }));
    return () => {
      ignore = true;
    };
  }, [version]);

  async function runScan() {
    setScan({ busy: true, message: "" });
    try {
      const res = await fetch("/api/guardian/scan", { method: "POST" });
      const body = await res.json().catch(() => null);
      setScan({ busy: false, message: res.ok ? `Scanned ${body.scanned} links.` : (body?.error?.message ?? "Scan failed.") });
      if (res.ok) setVersion((v) => v + 1);
    } catch {
      setScan({ busy: false, message: "Network error. Please try again." });
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Link Guardian</h1>
          <p className="mt-1 max-w-2xl text-sm text-zinc-500">
            Every destination gets a risk score from warning signs in its address (look-alike brands, raw IPs,
            program downloads…), plus Cloudflare&apos;s malware and phishing filter and reports from visitors. Scores warn you; they never
            block a link.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {scan.message && <p role="status" className="text-sm text-zinc-500">{scan.message}</p>}
          <button
            type="button"
            onClick={runScan}
            disabled={scan.busy}
            className="rounded-xl bg-linear-to-r from-orange-500 to-orange-600 px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            {scan.busy ? "Scanning…" : "Scan all links"}
          </button>
        </div>
      </header>

      {state.status === "loading" && <Box>Checking your links…</Box>}
      {state.status === "error" && <Box tone="error">{state.error}</Box>}
      {state.status === "ready" && <Overview data={state.data} />}
    </div>
  );
}

function Overview({ data }) {
  const { summary, risky, reports } = data;
  if (summary.total === 0) {
    return (
      <Box>
        No links yet. <Link href="/dashboard/links" className="font-medium text-orange-600">Create one</Link> and
        Guardian will score it.
      </Box>
    );
  }
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Links checked" value={summary.total} />
        <Stat label="Low risk" value={summary.low} dot={RISK_STYLES.low.bar} />
        <Stat label="Medium risk" value={summary.medium} dot={RISK_STYLES.medium.bar} />
        <Stat label="High risk" value={summary.high} dot={RISK_STYLES.high.bar} />
        <Stat label="Reported by visitors" value={summary.reported} dot="bg-blue-600" />
      </div>
      <Distribution summary={summary} />

      <section className="rounded-2xl border border-zinc-200 bg-white shadow-sm">
        <h2 className="border-b border-zinc-100 px-5 py-3 font-semibold">Links that need a look</h2>
        {risky.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-zinc-500">🛡️ All clear: no warning signs in any of your links.</p>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {risky.map((link) => (
              <li key={link.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-start sm:gap-6">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/dashboard/links/${link.id}`} className="font-mono font-semibold text-blue-700 hover:underline">
                      /{link.code}
                    </Link>
                    <RiskBadge risk={link.risk} />
                    {link.safetyStatus === "unsafe" && (
                      <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-semibold text-white">Blocked by safety check</span>
                    )}
                    {link.reportCount > 0 && (
                      <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-700">
                        {link.reportCount} {link.reportCount === 1 ? "report" : "reports"}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 truncate text-sm text-zinc-500" title={link.longUrl}>→ {link.longUrl}</p>
                  <ul className="mt-2 flex flex-col gap-1 text-sm text-zinc-600">
                    {(link.risk?.reasons ?? []).map((reason) => (
                      <li key={reason.code}>• {reason.text}</li>
                    ))}
                  </ul>
                </div>
                <div className="w-full sm:w-40">
                  <RiskMeter risk={link.risk} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Last result of "Check destination" on the link page, only for links that failed it. */}
      {data.broken?.length > 0 && (
        <section className="rounded-2xl border border-zinc-200 bg-white shadow-sm">
          <h2 className="border-b border-zinc-100 px-5 py-3 font-semibold">Destinations that failed their last check</h2>
          <ul className="divide-y divide-zinc-100 text-sm">
            {data.broken.map((link) => {
              const label = healthLabel(link.health);
              return (
                <li key={link.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <Link href={`/dashboard/links/${link.id}`} className="font-mono font-medium text-blue-700 hover:underline">
                    /{link.code}
                  </Link>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${label.className}`}>{label.text}</span>
                  <span className="min-w-0 flex-1 truncate text-zinc-500" title={link.longUrl}>→ {link.longUrl}</span>
                  {link.health.checkedAt && (
                    <span className="text-xs text-zinc-400">{dateFormat.format(new Date(link.health.checkedAt))}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="rounded-2xl border border-zinc-200 bg-white shadow-sm">
        <h2 className="border-b border-zinc-100 px-5 py-3 font-semibold">Reports from visitors</h2>
        {reports.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-zinc-500">No one has reported your links.</p>
        ) : (
          <ul className="divide-y divide-zinc-100 text-sm">
            {reports.map((report) => (
              <li key={report.id} className="flex flex-wrap items-start gap-3 px-5 py-3">
                <span className="font-mono font-medium text-blue-700">/{report.code}</span>
                <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">
                  {REASON_LABELS[report.reason]}
                </span>
                <span className="min-w-0 flex-1 text-zinc-600">{report.details ?? "No details given."}</span>
                <span className="text-xs text-zinc-400">{dateFormat.format(new Date(report.createdAt))}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

// One bar split into low / medium / high.
function Distribution({ summary }) {
  const parts = ["low", "medium", "high"].filter((level) => summary[level] > 0);
  return (
    <div className="flex h-3 w-full overflow-hidden rounded-full bg-zinc-100" aria-hidden="true">
      {parts.map((level) => (
        <div key={level} className={RISK_STYLES[level].bar} style={{ width: `${(summary[level] / summary.total) * 100}%` }} />
      ))}
    </div>
  );
}

function Stat({ label, value, dot }) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4">
      <p className="flex items-center gap-1.5 text-xs text-zinc-500">
        {dot && <span aria-hidden="true" className={`h-2 w-2 rounded-full ${dot}`} />}
        {label}
      </p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  );
}

function Box({ tone, children }) {
  return (
    <p
      role={tone === "error" ? "alert" : undefined}
      className={`rounded-2xl border border-zinc-200 bg-white px-5 py-8 text-center text-sm ${tone === "error" ? "text-red-600" : "text-zinc-500"}`}
    >
      {children}
    </p>
  );
}
