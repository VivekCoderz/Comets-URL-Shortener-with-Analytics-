import { BrandMark } from "@/components/BrandLogo";

// Shown while a dashboard page loads (PRD FR-14): the CometURL comet gently
// bobbing above skeleton blocks shaped like the page.
export default function DashboardLoading() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading">
      <div className="flex items-center gap-3 py-2">
        <BrandMark className="animate-comet-bob h-10 w-10" />
        <span className="text-sm font-medium text-zinc-500">Loading…</span>
      </div>
      <div className="h-8 w-48 animate-pulse rounded-lg bg-zinc-200" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <div
            key={index}
            className="h-24 animate-pulse rounded-2xl bg-zinc-200"
          />
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-2xl bg-zinc-200" />
    </div>
  );
}
