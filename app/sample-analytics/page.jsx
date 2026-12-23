import Link from "next/link";
import PublicPage from "@/components/PublicPage";
import SampleDashboard from "@/components/SampleDashboard";
import { pageMetadata } from "@/lib/site";

// /sample-analytics: what the analytics of a link look like, open without an
// account. All numbers are made up and the page says so.
export const metadata = pageMetadata({
  title: "Sample Link Analytics Dashboard · CometURL",
  description: "See what CometURL shows about a short link or QR code: clicks by day, country, device and source. Sample data, no sign-up needed.",
  path: "/sample-analytics",
});

export default function SampleAnalyticsPage() {
  return (
    <PublicPage
      eyebrow="Sample dashboard"
      title="See what you get after sign-up"
      intro="This is the analytics screen of one link. The numbers here are an example. With a free account you see the same screen for your own links."
      breadcrumbs={[
        { name: "Home", path: "/" },
        { name: "Sample dashboard", path: "/sample-analytics" },
      ]}
      width="max-w-6xl"
    >
      <SampleDashboard />
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/signup" className="rounded-xl bg-white px-6 py-3 font-semibold text-zinc-900 transition hover:bg-zinc-200">
          Create free account
        </Link>
        <Link href="/" className="rounded-xl border border-white/30 px-6 py-3 font-semibold transition hover:bg-white/10">
          Make a link first
        </Link>
      </div>
    </PublicPage>
  );
}
