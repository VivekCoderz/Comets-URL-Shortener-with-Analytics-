"use client";

import { useEffect, useState } from "react";

// /dashboard/emails: turn our two emails on or off (GET and PATCH
// /api/email/preferences). Each email also has its own "stop" link.

const KINDS = [
  { id: "firstClick", label: "First click on a link", hint: "An email when someone opens one of your links for the first time." },
  { id: "weekly", label: "Weekly report", hint: "Every Monday: last week's clicks and your top links. Not sent in a week without clicks." },
];

async function request(options) {
  const res = await fetch("/api/email/preferences", options);
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error?.message ?? "Something went wrong. Please try again.");
  return body;
}

export default function EmailsPage() {
  const [data, setData] = useState(null); // { email, prefs, available }
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;
    request()
      .then((body) => !ignore && setData(body))
      .catch((err) => !ignore && setError(err.message));
    return () => {
      ignore = true;
    };
  }, []);

  async function change(id, on) {
    setSaving(true);
    setError("");
    try {
      setData(
        await request({
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ [id]: on }),
        }),
      );
    } catch (err) {
      setError(err.message);
    }
    setSaving(false);
  }

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-2xl font-semibold">Email alerts</h1>
        <p className="mt-1 text-sm break-words text-zinc-500">
          {data ? `Sent to ${data.email}.` : "Choose which emails you get from us."}
        </p>
      </header>

      {data && !data.available && (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
          We are not sending emails yet. Your choices below are saved for when we start.
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-2xl border border-zinc-200 bg-white px-5 py-4 text-sm text-red-600">
          {error}
        </p>
      )}
      {!data && !error && (
        <p className="rounded-2xl border border-zinc-200 bg-white px-5 py-8 text-center text-sm text-zinc-500">Loading…</p>
      )}

      {data && (
        <div className="divide-y divide-zinc-100 rounded-2xl border border-zinc-200 bg-white shadow-sm">
          {KINDS.map(({ id, label, hint }) => (
            <label key={id} className="flex cursor-pointer items-center justify-between gap-4 px-5 py-4">
              <span>
                <span className="block font-medium">{label}</span>
                <span className="mt-0.5 block text-sm text-zinc-500">{hint}</span>
              </span>
              <input
                type="checkbox"
                checked={data.prefs[id]}
                disabled={saving}
                onChange={(event) => change(id, event.target.checked)}
                className="h-5 w-5 shrink-0 accent-orange-600"
              />
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
