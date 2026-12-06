import { Suspense } from "react";
import ReportForm from "@/components/ReportForm";
import SiteHeader from "@/components/SiteHeader";

// /report: anyone can tell us a short link leads somewhere harmful.
// The form posts to POST /api/report; the owner sees it in Link Guardian.
// /report?link=abc fills in the link.
export const metadata = {
  title: "Report a link · CometURL",
  alternates: { canonical: "/report" },
  description: "Report a CometURL short link that leads to phishing, malware, spam or a scam.",
};

// searchParams is only known per request, so the form streams in inside <Suspense>.
async function FormWithLink({ searchParams }) {
  const { link } = await searchParams;
  return <ReportForm initialLink={typeof link === "string" ? link.slice(0, 300) : ""} />;
}

export default function ReportPage({ searchParams }) {
  return (
    <div className="relative flex flex-1 flex-col overflow-x-clip bg-[#050B2B] text-white">
      <div className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-blue-600/25 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-24 h-96 w-96 rounded-full bg-orange-600/20 blur-3xl" />

      <SiteHeader dark />

      <main className="relative mx-auto flex w-full max-w-xl flex-col gap-6 px-4 py-12">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Report a short link</h1>
          <p className="mt-2 text-zinc-300">
            Did a CometURL link take you to a fake login page, a virus or a scam? Tell us. We don&apos;t ask who you
            are, and we never store your IP address.
          </p>
        </div>
        <Suspense fallback={<div className="h-96 rounded-2xl border border-white/10 bg-white/5" />}>
          <FormWithLink searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
