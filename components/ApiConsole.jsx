"use client";

import { useState } from "react";

// "Try it" console on /docs: sends a real request to /api/v1 with the key the
// visitor pastes. The key stays in this browser tab's memory only: it is never
// saved, logged or sent anywhere except to our own /api/v1.

const PRESETS = [
  {
    label: "GET /api/v1/links",
    method: "GET",
    path: "/api/v1/links?limit=5",
    body: "",
  },
  {
    label: "POST /api/v1/links",
    method: "POST",
    path: "/api/v1/links",
    body: JSON.stringify(
      {
        longUrl: "https://example.com/hello-from-the-api",
        title: "Made in the API console",
      },
      null,
      2,
    ),
  },
  {
    label: "GET analytics",
    method: "GET",
    path: "/api/v1/links/YOUR-CODE/analytics?range=7",
    body: "",
  },
];

export default function ApiConsole() {
  const [key, setKey] = useState("");
  const [preset, setPreset] = useState(0);
  const [method, setMethod] = useState(PRESETS[0].method);
  const [path, setPath] = useState(PRESETS[0].path);
  const [body, setBody] = useState(PRESETS[0].body);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  function pick(index) {
    setPreset(index);
    setMethod(PRESETS[index].method);
    setPath(PRESETS[index].path);
    setBody(PRESETS[index].body);
    setResult(null);
  }

  async function send(event) {
    event.preventDefault();
    // Only our own API: a path, never a full URL to another site.
    if (!path.startsWith("/api/v1/")) {
      setResult({ status: "—", text: "The path must start with /api/v1/" });
      return;
    }
    setBusy(true);
    const started = performance.now();
    try {
      const response = await fetch(path, {
        method,
        headers: {
          ...(key ? { Authorization: `Bearer ${key.trim()}` } : {}),
          ...(method === "POST" ? { "Content-Type": "application/json" } : {}),
        },
        ...(method === "POST" ? { body } : {}),
      });
      const text = await response.text();
      let pretty = text;
      try {
        pretty = JSON.stringify(JSON.parse(text), null, 2);
      } catch {
        // not JSON: show as is
      }
      const limits = [
        "x-ratelimit-limit",
        "x-ratelimit-remaining",
        "x-ratelimit-reset",
        "retry-after",
      ]
        .filter((name) => response.headers.has(name))
        .map((name) => `${name}: ${response.headers.get(name)}`);
      setResult({
        status: response.status,
        ms: Math.round(performance.now() - started),
        text: pretty,
        limits,
      });
    } catch (error) {
      setResult({ status: "—", text: `Request failed: ${error.message}` });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={send}
      className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/5 p-5"
    >
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((item, index) => (
          <button
            key={item.label}
            type="button"
            onClick={() => pick(index)}
            aria-pressed={preset === index}
            className={`rounded-lg px-3 py-1.5 font-mono text-xs ${
              preset === index
                ? "bg-orange-500 text-white"
                : "bg-white/10 text-zinc-200 hover:bg-white/15"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <label className="flex flex-col gap-1 text-sm">
        <span className="text-zinc-300">API key</span>
        <input
          type="password"
          value={key}
          onChange={(event) => setKey(event.target.value)}
          placeholder="sk_…  (Dashboard → API keys)"
          autoComplete="off"
          spellCheck={false}
          className="rounded-lg border border-white/15 bg-black/30 px-3 py-2 font-mono text-sm outline-none focus:border-orange-400"
        />
      </label>

      <div className="flex gap-2">
        <select
          value={method}
          onChange={(event) => setMethod(event.target.value)}
          aria-label="Method"
          className="rounded-lg border border-white/15 bg-black/30 px-2 py-2 font-mono text-sm"
        >
          <option>GET</option>
          <option>POST</option>
        </select>
        <input
          value={path}
          onChange={(event) => setPath(event.target.value)}
          aria-label="Path"
          spellCheck={false}
          className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/30 px-3 py-2 font-mono text-sm outline-none focus:border-orange-400"
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-linear-to-r from-orange-500 to-orange-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {busy ? "Sending…" : "Send"}
        </button>
      </div>

      {method === "POST" && (
        <textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          aria-label="JSON body"
          rows={5}
          spellCheck={false}
          className="rounded-lg border border-white/15 bg-black/30 px-3 py-2 font-mono text-xs outline-none focus:border-orange-400"
        />
      )}

      {result && (
        <div className="overflow-hidden rounded-lg border border-white/10">
          <p className="flex flex-wrap items-center gap-3 bg-black/40 px-3 py-2 font-mono text-xs">
            <span
              className={`rounded px-1.5 py-0.5 font-semibold ${
                typeof result.status === "number" && result.status < 400
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "bg-red-500/20 text-red-300"
              }`}
            >
              {result.status}
            </span>
            {result.ms !== undefined && (
              <span className="text-zinc-400">{result.ms} ms</span>
            )}
            {result.limits?.map((line) => (
              <span key={line} className="text-zinc-400">
                {line}
              </span>
            ))}
          </p>
          <pre className="max-h-80 overflow-auto bg-black/30 p-3 text-xs text-zinc-200">
            {result.text}
          </pre>
        </div>
      )}
    </form>
  );
}
