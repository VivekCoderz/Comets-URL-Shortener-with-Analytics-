import { BrandMark } from "@/components/BrandLogo";
import StatusPage from "@/components/StatusPage";

// Shown for any unknown page, and for a short code that doesn't exist or was
// deleted: the redirect route (app/[code]/route.js) calls notFound(), and
// Next.js renders this file with a 404 status.
export const metadata = { title: "Link not found · CometURL" };

// "404" where the 0 is a planet with the CometURL comet orbiting it.
function LostInSpace() {
  return (
    <div
      className="flex items-center gap-2 text-7xl font-black tracking-tighter sm:text-8xl"
      aria-label="404"
    >
      <span aria-hidden="true">4</span>
      <span
        aria-hidden="true"
        className="relative grid h-24 w-24 place-items-center sm:h-28 sm:w-28"
      >
        <span className="absolute inset-2 rounded-full bg-linear-to-br from-blue-600 to-[#050B2B] shadow-[inset_-8px_-8px_20px_rgba(0,0,0,0.5)]" />
        <span className="absolute inset-0 rounded-full border border-dashed border-white/20" />
        <span className="animate-orbit absolute inset-0">
          <BrandMark className="absolute -top-3 left-1/2 h-9 w-9 -translate-x-1/2" />
        </span>
      </span>
      <span aria-hidden="true">4</span>
    </div>
  );
}

export default function NotFound() {
  return (
    <StatusPage
      badge={<LostInSpace />}
      title="This link drifted into space"
      message="Check the link for typos. It may also have been deleted by its owner."
      actionLabel="Back to CometURL"
    />
  );
}
