"use client";

import { useParams } from "next/navigation";
import { useState } from "react";

// /p/[code]: password form for protected links (PRD FR-09, rule 7.6).
// The redirect sends visitors here; the password is posted in the body,
// never put in the URL.
export default function UnlockForm() {
  const params = useParams();
  const code = Array.isArray(params?.code)
    ? params.code[0]
    : (params?.code ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      // Ask for JSON: the route answers 200 { url } and we move the browser
      // ourselves. A fetch() cannot follow a 302 to another website.
      const res = await fetch(`/api/r/${encodeURIComponent(code)}/unlock`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ password }),
      });
      const body = await res.json().catch(() => null);

      if (res.ok && body?.url) {
        window.location.assign(body.url);
        return;
      }
      setError(body?.error?.message ?? "Password is incorrect");
      setPassword("");
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#050B2B] px-4 text-white">
      <div className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-orange-600/30 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 -bottom-24 h-96 w-96 rounded-full bg-blue-600/20 blur-3xl" />

      <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-white/5 p-6 shadow-2xl backdrop-blur">
        <p className="flex items-center gap-2 text-sm tracking-[0.2em] text-orange-300 uppercase">
          <span aria-hidden="true">🔒</span> Protected link
        </p>
        <h1 className="mt-3 text-2xl font-semibold">Enter the password</h1>
        <p className="mt-1 text-sm text-zinc-400">
          The owner of <span className="font-mono text-zinc-200">/{code}</span>{" "}
          protected it with a password.
        </p>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label className="block">
            <span className="mb-2 block text-sm text-zinc-300">Password</span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              autoFocus
              maxLength={128}
              className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2.5 text-white outline-none placeholder:text-zinc-500 focus:border-orange-400"
              placeholder="Enter the link password"
              required
            />
          </label>

          {error && (
            <p role="alert" className="text-sm text-red-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-linear-to-r from-orange-500 to-orange-600 px-4 py-3 font-medium text-white transition hover:opacity-90 disabled:opacity-60"
          >
            {loading ? "Checking…" : "Open link"}
          </button>
        </form>
      </div>
    </main>
  );
}
