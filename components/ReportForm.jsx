"use client";

import { useState } from "react";

// The /report form. The server checks everything again (POST /api/report).
// `initialLink` comes from /report?link=abc (e.g. the "blocked" page).

const REASONS = [
  ["phishing", "Phishing (fake login or bank page)"],
  ["malware", "Malware or a harmful download"],
  ["scam", "Scam or fraud"],
  ["spam", "Spam"],
  ["other", "Something else"],
];

const field =
  "w-full rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-white outline-none placeholder:text-zinc-500 focus:border-orange-500 focus:ring-4 focus:ring-orange-500/20";

export default function ReportForm({ initialLink = "" }) {
  const [form, setForm] = useState({ link: initialLink, reason: "phishing", details: "" });
  const [status, setStatus] = useState({ type: "idle", message: "" }); // idle | sending | sent | error

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  async function handleSubmit(event) {
    event.preventDefault();
    setStatus({ type: "sending", message: "" });
    try {
      const res = await fetch("/api/report", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...form, details: form.details || undefined }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setStatus({ type: "error", message: body?.error?.message ?? "Could not send the report." });
        return;
      }
      setStatus({ type: "sent", message: "" });
    } catch {
      setStatus({ type: "error", message: "Network error. Please try again." });
    }
  }

  if (status.type === "sent") {
    return (
      <div role="status" className="rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-6">
        <p className="font-semibold text-emerald-300">Thanks, your report was sent.</p>
        <p className="mt-1 text-sm text-zinc-300">
          The link&apos;s owner sees it right away, and links confirmed as harmful by Google Safe Browsing are blocked
          automatically.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur">
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Short link
        <input value={form.link} onChange={update("link")} required maxLength={300} placeholder="cometurl.vercel.app/abc123" className={`${field} font-normal`} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        What&apos;s wrong with it?
        <select value={form.reason} onChange={update("reason")} className={`${field} font-normal [&>option]:text-zinc-900`}>
          {REASONS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Details <span className="font-normal text-zinc-400">(optional)</span>
        <textarea value={form.details} onChange={update("details")} maxLength={500} rows={4} placeholder="What did the page ask you for?" className={`${field} font-normal`} />
        <span className="self-end text-xs font-normal text-zinc-500">{form.details.length}/500</span>
      </label>
      {status.type === "error" && (
        <p role="alert" className="text-sm text-red-400">
          {status.message}
        </p>
      )}
      <button
        type="submit"
        disabled={status.type === "sending" || !form.link.trim()}
        className="rounded-xl bg-linear-to-r from-orange-500 to-orange-600 px-5 py-3 font-semibold text-white hover:opacity-90 disabled:opacity-50"
      >
        {status.type === "sending" ? "Sending…" : "Send report"}
      </button>
    </form>
  );
}
