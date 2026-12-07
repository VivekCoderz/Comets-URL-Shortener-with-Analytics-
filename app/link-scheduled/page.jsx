import StatusPage from "@/components/StatusPage";
import { NO_INDEX } from "@/lib/site";

// The redirect sends visitors here when the owner set a start time
// (smart routing, lib/routing.js) that hasn't come yet, and no fallback URL.
export const metadata = { title: "Not live yet · CometURL", robots: NO_INDEX };

export default function LinkScheduledPage() {
  return (
    <StatusPage
      badge={
        <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10 text-3xl ring-1 ring-white/15" aria-hidden="true">
          🚀
        </span>
      }
      title="This link isn't live yet"
      message="The owner scheduled this link to start working later. Try again a little closer to the launch."
      actionLabel="Create your own short link"
    />
  );
}
