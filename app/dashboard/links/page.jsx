"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import CopyButton from "@/components/CopyButton";
import LinkForm from "@/components/LinkForm";
import LinkTable from "@/components/LinkTable";
import ShareButtons from "@/components/ShareButtons";

// /dashboard/links: create form on top, the user's links below (screen 06).
// proxy.js already sends logged-out users to /login before this page loads.
export default function MyLinksPage() {
  // Bumping this number makes LinkTable load the list again,
  // so a new link appears in the table straight after Shorten.
  const [refreshKey, setRefreshKey] = useState(0);
  // The link shown in the orange card: the one just made, or the old one the
  // user chose with "Use existing link" (duplicate prompt). { link, existing }
  const [latest, setLatest] = useState(null);

  function handleCreated(link, { existing }) {
    setLatest({ link, existing });
    if (!existing) setRefreshKey((key) => key + 1);
  }

  return (
    <div className="flex flex-col gap-5">
      <LinkForm variant="card" onCreated={handleCreated} />

      {latest && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-orange-200 bg-orange-50 px-5 py-4">
          <div className="min-w-0">
            <p className="text-sm text-zinc-600">{latest.existing ? "Using your existing link" : "Your short link is ready"}</p>
            <p className="truncate font-mono font-semibold text-orange-700">
              {latest.link.shortUrl.replace(/^https?:\/\//, "")}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <CopyButton text={latest.link.shortUrl} />
            <ShareButtons shortUrl={latest.link.shortUrl} />
            {latest.link.id && (
              <Link
                href={`/dashboard/links/${latest.link.id}`}
                className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
              >
                QR &amp; stats
              </Link>
            )}
            <button
              type="button"
              onClick={() => setLatest(null)}
              aria-label="Close"
              className="rounded-lg px-3 py-2 text-sm text-zinc-500 hover:bg-orange-100"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Bulk shortening page and a CSV of every link (GET /api/links/export). */}
      <div className="flex flex-wrap justify-end gap-2">
        <Link
          href="/dashboard/links/bulk"
          className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium hover:bg-zinc-50"
        >
          📦 Bulk shorten
        </Link>
        <a
          href="/api/links/export"
          download
          className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium hover:bg-zinc-50"
        >
          ⬇ Export all links (CSV)
        </a>
      </div>

      {/* LinkTable reads its filters from the URL (useSearchParams), which
          needs a Suspense boundary in Next.js 16. */}
      <Suspense
        fallback={
          <p className="rounded-2xl border border-zinc-200 bg-white px-5 py-10 text-center text-sm text-zinc-500 shadow-sm">
            Loading your links…
          </p>
        }
      >
        <LinkTable refreshKey={refreshKey} />
      </Suspense>
    </div>
  );
}
