import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import StatusPage, { PRIMARY_BUTTON } from "@/components/StatusPage";
import { getLinkPreview } from "@/lib/preview";
import { NO_INDEX } from "@/lib/site";

// /preview/[code]: see where a short link goes before opening it
// (lib/preview.js). The destination is only shown as text, never fetched.
// "Continue to the link" goes through the normal short link (/{code}), so the
// usual rules (expiry, click limit, password, unsafe block) still apply.
export const metadata = { title: "Link preview · CometURL", robots: NO_INDEX };

const STATUS_TEXT = {
  active: { label: "Active", className: "bg-emerald-500/15 text-emerald-300 ring-emerald-400/30" },
  paused: { label: "Paused by its owner", className: "bg-zinc-500/20 text-zinc-200 ring-zinc-400/30" },
  scheduled: { label: "Scheduled: not live yet", className: "bg-blue-500/15 text-blue-200 ring-blue-400/30" },
  expired: { label: "Expired", className: "bg-amber-500/15 text-amber-200 ring-amber-400/30" },
};

function Pill({ className, children }) {
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${className}`}>{children}</span>;
}

// Where the link goes, or why we don't show it.
function Destination({ preview }) {
  if (preview.safety === "unsafe") {
    return (
      <p role="alert" className="rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-200 ring-1 ring-red-400/30">
        ⚠️ Blocked as unsafe: Google Safe Browsing flagged where this link goes as dangerous (malware or phishing),
        so we don&apos;t show or open it.
      </p>
    );
  }
  if (preview.hasPassword) {
    return (
      <p className="rounded-xl bg-white/5 px-4 py-3 text-sm text-zinc-200 ring-1 ring-white/10">
        🔒 This link is password protected. Its destination is shown only after the right password.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-1 text-left">
      <p className="text-xs tracking-wide text-zinc-400 uppercase">Goes to</p>
      {/* Plain text on purpose: the preview never links straight to the destination. */}
      <p className="rounded-xl bg-white/5 px-4 py-3 font-mono text-sm break-all text-zinc-100 ring-1 ring-white/10">
        {preview.destination}
      </p>
      {preview.hasRouting && (
        <p className="text-xs text-zinc-400">
          This link uses smart routing, so some visitors (by device, OS, country or an A/B test) go to a different page.
        </p>
      )}
    </div>
  );
}

async function Preview({ params }) {
  const { code } = await params; // in Next.js 16, params is a Promise
  const preview = await getLinkPreview(code);
  if (!preview) notFound();

  const status = STATUS_TEXT[preview.status];
  return (
    <StatusPage
      badge={
        <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10 text-3xl ring-1 ring-white/15" aria-hidden="true">
          🔍
        </span>
      }
      title="Link preview"
      message={preview.shortUrl}
    >
      <div className="flex w-full flex-col gap-4">
        <div className="flex flex-wrap justify-center gap-2">
          <Pill className={status.className}>{status.label}</Pill>
          {preview.safety === "unsafe" && <Pill className="bg-red-500/20 text-red-200 ring-red-400/30">Blocked as unsafe</Pill>}
          {preview.safety === "reported" && (
            <Pill className="bg-amber-500/15 text-amber-200 ring-amber-400/30">Reported by visitors</Pill>
          )}
          {preview.safety === "safe" && (
            <Pill className="bg-emerald-500/15 text-emerald-300 ring-emerald-400/30">
              {preview.safeBrowsingChecked ? "Safe Browsing: no threats found" : "No safety warnings"}
            </Pill>
          )}
        </div>

        <Destination preview={preview} />

        {/* The redirect sends scheduled or expired links to the owner's fallback page, if set. */}
        {preview.usesFallback && preview.safety !== "unsafe" && (
          <p className="text-xs text-zinc-300">
            This link is {preview.status === "scheduled" ? "not live yet" : "expired"}, so visitors are sent to a fallback
            page chosen by its owner.
          </p>
        )}

        {preview.safety === "reported" && (
          <p className="text-xs text-amber-200">
            Someone reported this link as harmful. Take care before you continue.
          </p>
        )}

        <div className="flex flex-wrap justify-center gap-3">
          {preview.safety !== "unsafe" && (
            // A plain <a>: /{code} is the redirect route, not a page, so the
            // browser must really go there (no client-side navigation).
            <a href={`/${preview.code}`} rel="nofollow" className={PRIMARY_BUTTON}>
              Continue to the link
            </a>
          )}
          <Link href={`/report?link=${preview.code}`} className="mt-2 px-3 py-2.5 text-sm text-zinc-300 underline hover:text-white">
            Report this link
          </Link>
        </div>
      </div>
    </StatusPage>
  );
}

export default function PreviewPage({ params }) {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[#050B2B]" />}>
      <Preview params={params} />
    </Suspense>
  );
}
