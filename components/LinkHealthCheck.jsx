"use client";

import { useState } from "react";

// "Check destination" card on the link details page. Calls
// POST /api/links/[id]/check (lib/linkCheck.js) and shows the answer.
//   initialHealth  the last saved result (Link.health) or null

const dateFormat = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

// One line of text + colour for a check result. Also used by Link Guardian.
export function healthLabel(health) {
  if (health.error || health.status == null) {
    return { text: `Could not reach: ${health.error ?? "no answer"}`, className: "bg-zinc-100 text-zinc-700" };
  }
  if (!health.ok) return { text: `Broken: ${health.status}`, className: "bg-red-100 text-red-700" };
  if (health.redirects > 0) {
    return { text: `Redirects to ${health.finalUrl}`, className: "bg-blue-100 text-blue-700" };
  }
  return { text: `Working (${health.status})`, className: "bg-emerald-100 text-emerald-700" };
}

export default function LinkHealthCheck({ linkId, initialHealth }) {
  const [health, setHealth] = useState(initialHealth);
  const [state, setState] = useState({ busy: false, error: "" });

  async function runCheck() {
    setState({ busy: true, error: "" });
    try {
      const res = await fetch(`/api/links/${linkId}/check`, { method: "POST" });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setState({ busy: false, error: body?.error?.message ?? "Check failed. Please try again." });
        return;
      }
      setHealth(body);
      setState({ busy: false, error: "" });
    } catch {
      setState({ busy: false, error: "Network error. Please try again." });
    }
  }

  const label = health ? healthLabel(health) : null;

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-semibold">Destination check</h2>
          <p className="mt-1 text-sm text-zinc-500">
            Opens the destination from our server and reports whether it still works.
          </p>
        </div>
        <button
          type="button"
          onClick={runCheck}
          disabled={state.busy}
          className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-semibold text-zinc-800 hover:bg-zinc-50 disabled:opacity-50"
        >
          {state.busy ? "Checking…" : "Check destination"}
        </button>
      </div>

      {label && (
        <p className="mt-3 flex flex-wrap items-center gap-2 text-sm" role="status">
          <span className={`max-w-full truncate rounded-full px-2.5 py-0.5 font-medium ${label.className}`} title={label.text}>
            {label.text}
          </span>
          {health.checkedAt && (
            <span className="text-xs text-zinc-400">Checked {dateFormat.format(new Date(health.checkedAt))}</span>
          )}
        </p>
      )}
      {state.error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {state.error}
        </p>
      )}
    </section>
  );
}
