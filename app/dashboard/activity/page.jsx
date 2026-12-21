"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AUDIT_LABELS as LABELS, describeAudit as describe } from "@/lib/auditLabels";

// /dashboard/activity: what happened on your account (GET /api/audit).
// Logins, failed logins, API keys, plan changes and link changes, 90 days.
// Also has "Log out of all devices" (POST /api/auth/logout-all).

const timeFormat = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

// "Mozilla/5.0 (Windows NT 10.0…) … Chrome/120" → "Chrome on Windows" (rough, for display).
function shortAgent(ua) {
  if (!ua) return null;
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : null;
  const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : null;
  return browser && os ? `${browser} on ${os}` : (browser ?? os ?? "API client");
}

// "Log out of all devices": asks once to confirm, then signs out every
// browser (this one too) and goes to /login.
function LogoutAllDevices() {
  const router = useRouter();
  const [step, setStep] = useState("idle"); // idle → confirm → working
  const [error, setError] = useState("");

  async function logoutAll() {
    setStep("working");
    setError("");
    try {
      const res = await fetch("/api/auth/logout-all", { method: "POST" });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error?.message ?? "Could not log out of all devices. Please try again.");
      }
      router.replace("/login");
    } catch (err) {
      setError(err.message);
      setStep("confirm");
    }
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white px-5 py-4 shadow-sm">
      <h2 className="font-medium">Log out of all devices</h2>
      <p className="mt-1 text-sm text-zinc-500">
        See a login you don&apos;t recognise? This signs you out everywhere, including this browser. API keys keep
        working; revoke them on the API keys page.
      </p>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {step === "idle" ? (
          <button
            type="button"
            onClick={() => setStep("confirm")}
            className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium hover:bg-zinc-50"
          >
            Log out of all devices
          </button>
        ) : (
          <>
            <span className="text-sm">Are you sure? You will need to log in again.</span>
            <button
              type="button"
              onClick={logoutAll}
              disabled={step === "working"}
              className="rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
            >
              {step === "working" ? "Logging out…" : "Yes, log out everywhere"}
            </button>
            <button
              type="button"
              onClick={() => setStep("idle")}
              disabled={step === "working"}
              className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium hover:bg-zinc-50 disabled:opacity-50"
            >
              Cancel
            </button>
          </>
        )}
      </div>
    </section>
  );
}

export default function ActivityPage() {
  const [entries, setEntries] = useState([]);
  const [state, setState] = useState({ status: "loading", next: null, error: "" });
  const [before, setBefore] = useState(null); // set by "Load older"

  useEffect(() => {
    let ignore = false;
    fetch(`/api/audit${before ? `?before=${encodeURIComponent(before)}` : ""}`)
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!res.ok) throw new Error(body?.error?.message ?? "Could not load your activity.");
        return body;
      })
      .then((body) => {
        if (ignore) return;
        setEntries((current) => (before ? [...current, ...body.entries] : body.entries));
        setState({ status: "ready", next: body.nextBefore, error: "" });
      })
      .catch((error) => !ignore && setState({ status: "error", next: null, error: error.message }));
    return () => {
      ignore = true;
    };
  }, [before]);

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-2xl font-semibold">Activity</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Sign-ins and changes on your account from the last 90 days. A failed login you don&apos;t recognise? Change
          your password. We never keep IP addresses, only a short device code.
        </p>
      </header>

      <LogoutAllDevices />

      {state.status === "error" && (
        <p role="alert" className="rounded-2xl border border-zinc-200 bg-white px-5 py-8 text-center text-sm text-red-600">
          {state.error}
        </p>
      )}
      {state.status === "loading" && entries.length === 0 && (
        <p className="rounded-2xl border border-zinc-200 bg-white px-5 py-8 text-center text-sm text-zinc-500">Loading…</p>
      )}
      {state.status === "ready" && entries.length === 0 && (
        <p className="rounded-2xl border border-zinc-200 bg-white px-5 py-8 text-center text-sm text-zinc-500">No activity yet.</p>
      )}

      {entries.length > 0 && (
        <ol className="divide-y divide-zinc-100 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
          {entries.map((entry) => {
            const [icon, label] = LABELS[entry.action] ?? ["•", entry.action];
            const agent = shortAgent(entry.userAgent);
            return (
              <li
                key={entry.id}
                className={`flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3 text-sm ${entry.action === "login_failed" ? "bg-amber-50/60" : ""}`}
              >
                <span aria-hidden="true" className="w-6 text-center">{icon}</span>
                <span className="font-medium">{label}</span>
                <span className="min-w-0 flex-1 truncate font-mono text-xs text-zinc-500">{describe(entry)}</span>
                {agent && <span className="text-xs text-zinc-500">{agent}</span>}
                {entry.device && (
                  <span title="Device code (from a salted hash, not your IP)" className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] text-zinc-500">
                    #{entry.device}
                  </span>
                )}
                <time dateTime={entry.createdAt} className="w-28 text-right text-xs whitespace-nowrap text-zinc-400">
                  {timeFormat.format(new Date(entry.createdAt))}
                </time>
              </li>
            );
          })}
        </ol>
      )}

      {state.next && (
        <div>
          <button
            type="button"
            onClick={() => {
              setState((current) => ({ ...current, status: "loading" }));
              setBefore(state.next);
            }}
            className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium hover:bg-zinc-50"
          >
            Load older
          </button>
        </div>
      )}
    </div>
  );
}
