"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import CopyButton from "@/components/CopyButton";
import { track } from "@/lib/analytics";
import { BULK_MAX_ITEMS, parseBulkInput } from "@/lib/bulk";
import { toCsv } from "@/lib/csv";

// /dashboard/links/bulk: shorten many links at once.
//   1. Paste one URL per line (optionally ",alias"), or pick a .csv file.
//   2. The preview counts the links and flags obvious mistakes (lib/bulk.js).
//   3. "Shorten" sends the good rows to POST /api/links/bulk, which runs each
//      one through the same rules as the normal form, daily limit included.
//   4. A results table with Copy buttons and "Download results as CSV".
// proxy.js already sends logged-out users to /login before this page loads.

const smallButton =
  "rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium hover:bg-zinc-50";
const card = "rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm";

const EXAMPLE = `https://example.com/summer-sale,summer-sale
https://example.com/blog/how-to-start
"https://example.com/search?tags=a,b",tagged`;

// Readable text for a few result codes; the rest use the server's message.
function resultText(result) {
  if (result.skipped) return `Not sent: ${result.error.message}`;
  if (result.existing) return "Already yours (existing link)";
  if (result.ok) return "Created";
  return result.error?.message ?? "Failed";
}

export default function BulkShortenPage() {
  const [text, setText] = useState("");
  const [quota, setQuota] = useState(null); // { limit, used, remaining } or null
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState(null); // rows shown after Shorten

  // Today's allowance, from the same place as the "37 of 50 left today" chip.
  useEffect(() => {
    let ignore = false;
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => !ignore && setQuota(body?.quota ?? null))
      .catch(() => {});
    return () => {
      ignore = true;
    };
  }, []);

  const rows = parseBulkInput(text);
  const ready = rows.filter((row) => !row.problem);
  const flagged = rows.filter((row) => row.problem);
  const tooMany = ready.length > BULK_MAX_ITEMS;
  const overQuota = quota !== null && ready.length > quota.remaining;

  // A .csv (or .txt) file is read here in the browser and put in the box,
  // so the user can still check and edit it before sending.
  async function handleFile(event) {
    const file = event.target.files?.[0];
    event.target.value = ""; // picking the same file again still works
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setError("That file is larger than 1 MB. Up to 100 links fit in a much smaller file.");
      return;
    }
    setError("");
    setText(await file.text());
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    if (ready.length === 0 || tooMany) return;

    setSending(true);
    try {
      const res = await fetch("/api/links/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: ready.map(({ longUrl, alias }) => (alias ? { longUrl, alias } : { longUrl })),
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.error?.message ?? "Something went wrong. Please try again.");
        return;
      }
      // Put the server's answers back next to the input rows, in order.
      // Rows that were flagged here were not sent and show why.
      let next = 0;
      setResults(
        rows.map((row) =>
          row.problem
            ? { line: row.line, longUrl: row.longUrl, ok: false, skipped: true, error: { message: row.problem } }
            : { line: row.line, ...body.results[next++] },
        ),
      );
      setQuota(body.quota ?? quota);
      // One optional analytics event per batch that made new links (no URLs sent).
      const created = (body.results ?? []).filter((result) => result.ok && !result.existing);
      if (created.length > 0) {
        track("url_shortened", { source: "bulk", has_alias: ready.some((row) => Boolean(row.alias)) });
      }
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setSending(false);
    }
  }

  // Builds the CSV in the browser and downloads it (nothing is sent anywhere).
  // toCsv() escapes cells that a spreadsheet would run as a formula.
  function downloadResults() {
    const csv = toCsv([
      ["line", "long_url", "short_url", "status", "error_code"],
      ...results.map((r) => [
        r.line,
        r.longUrl,
        r.shortUrl ?? "",
        r.ok ? (r.existing ? "existing" : "created") : "failed",
        r.ok ? "" : (r.error?.code ?? "NOT_SENT"),
      ]),
    ]);
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "comets-bulk-results.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm">
            <Link href="/dashboard/links" className="text-zinc-500 hover:text-zinc-900">
              ← My links
            </Link>
          </p>
          <h1 className="mt-1 text-2xl font-semibold">Bulk shorten</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Shorten up to {BULK_MAX_ITEMS} links at once. Each one follows the same rules as a
            single link, and counts towards your daily links.
          </p>
        </div>
        {quota && (
          <p
            className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              quota.remaining <= 0 ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${quota.remaining <= 0 ? "bg-red-500" : "bg-emerald-500"}`}
            />
            {quota.remaining} of {quota.limit} left today
          </p>
        )}
      </header>

      <form onSubmit={handleSubmit} noValidate className={`${card} flex flex-col gap-4`}>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Links, one per line
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={10}
            spellCheck={false}
            placeholder={EXAMPLE}
            className="w-full rounded-xl border border-zinc-300 px-4 py-3 font-mono text-sm font-normal outline-none placeholder:text-zinc-400 focus:border-orange-500 focus:ring-4 focus:ring-orange-100"
          />
        </label>
        <p className="text-xs text-zinc-500">
          Format: <code className="rounded bg-zinc-100 px-1">url</code> or{" "}
          <code className="rounded bg-zinc-100 px-1">url,alias</code>. A first line like{" "}
          <code className="rounded bg-zinc-100 px-1">url,alias</code> is skipped as a header. If a
          URL contains a comma, put it in double quotes.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <label className={`${smallButton} cursor-pointer`}>
            📄 Upload .csv
            <input type="file" accept=".csv,.txt,text/csv,text/plain" onChange={handleFile} className="sr-only" />
          </label>
          {text && (
            <button
              type="button"
              onClick={() => {
                setText("");
                setResults(null);
                setError("");
              }}
              className={smallButton}
            >
              Clear
            </button>
          )}
        </div>

        {/* Preview: how many will be sent, and what is wrong with the others. */}
        {rows.length > 0 && (
          <div className="flex flex-col gap-2 rounded-xl bg-zinc-50 px-4 py-3 text-sm">
            <p>
              <span className="font-semibold">{ready.length}</span> link{ready.length === 1 ? "" : "s"} ready
              {flagged.length > 0 && (
                <>
                  {" · "}
                  <span className="font-semibold text-red-600">{flagged.length}</span> with problems (not sent)
                </>
              )}
            </p>
            {flagged.length > 0 && (
              <ul className="flex max-h-40 flex-col gap-1 overflow-y-auto text-red-600">
                {flagged.map((row) => (
                  <li key={row.line} className="truncate" title={row.longUrl}>
                    Line {row.line}: {row.problem}
                  </li>
                ))}
              </ul>
            )}
            {tooMany && (
              <p role="alert" className="text-red-600">
                You can send at most {BULK_MAX_ITEMS} links at a time. Remove some lines or split the list.
              </p>
            )}
            {!tooMany && overQuota && (
              <p className="text-amber-700">
                You have {quota.remaining} links left today, so only the first {quota.remaining} will be
                created. The rest will fail with &quot;daily limit reached&quot;.
              </p>
            )}
          </div>
        )}

        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}

        <div>
          <button
            type="submit"
            disabled={sending || ready.length === 0 || tooMany}
            className="rounded-xl bg-linear-to-r from-orange-500 to-orange-600 px-7 py-3 font-semibold text-white shadow-lg shadow-orange-500/30 hover:opacity-90 disabled:opacity-60"
          >
            {sending ? "Shortening…" : `Shorten ${ready.length} link${ready.length === 1 ? "" : "s"}`}
          </button>
        </div>
      </form>

      {results && <ResultsTable results={results} onDownload={downloadResults} />}
    </div>
  );
}

function ResultsTable({ results, onDownload }) {
  const created = results.filter((r) => r.ok && !r.existing).length;
  const existing = results.filter((r) => r.existing).length;
  const failed = results.length - created - existing;

  return (
    <section aria-labelledby="bulk-results" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="bulk-results" className="font-semibold">
          Results: {created} created, {existing} already yours, {failed} failed
        </h2>
        <button type="button" onClick={onDownload} className={smallButton}>
          ⬇ Download results as CSV
        </button>
      </div>
      {/* Phones: each result is a block, so the new short link is visible at once. */}
      <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white shadow-sm">
        <table className="w-full max-md:block text-left text-sm">
          <thead className="max-md:hidden border-b border-zinc-200 text-xs font-medium tracking-wide text-zinc-500 uppercase">
            <tr>
              <th className="px-5 py-3 font-medium">Line</th>
              <th className="px-5 py-3 font-medium">Destination</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="px-5 py-3 font-medium">Short link</th>
            </tr>
          </thead>
          <tbody className="max-md:block divide-y divide-zinc-100">
            {results.map((r) => (
              <tr key={r.line} className="max-md:flex max-md:flex-col max-md:gap-1 max-md:p-4">
                <td className="px-5 py-3 text-zinc-500 max-md:p-0">
                  <span className="md:hidden">Line </span>
                  {r.line}
                </td>
                <td className="max-w-xs truncate px-5 py-3 text-zinc-600 max-md:max-w-full max-md:p-0" title={r.longUrl}>
                  {r.longUrl.replace(/^https?:\/\//, "")}
                </td>
                <td className={`px-5 py-3 max-md:p-0 ${r.ok ? "text-emerald-700" : "text-red-600"}`}>
                  {resultText(r)}
                </td>
                <td className="px-5 py-3 max-md:p-0">
                  {r.ok && (
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-orange-600 max-md:break-all md:whitespace-nowrap">
                        {r.shortUrl.replace(/^https?:\/\//, "")}
                      </span>
                      <CopyButton text={r.shortUrl} label="" />
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
