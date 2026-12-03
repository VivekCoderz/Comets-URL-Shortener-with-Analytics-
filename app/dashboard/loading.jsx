// Shown while a dashboard page loads (PRD FR-14).
export default function DashboardLoading() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading">
      <div className="h-8 w-48 animate-pulse rounded-lg bg-zinc-200" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="h-24 animate-pulse rounded-2xl bg-zinc-200" />
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-2xl bg-zinc-200" />
    </div>
  );
}
