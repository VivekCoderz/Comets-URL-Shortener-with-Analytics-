import { Suspense } from "react";
import UnlockForm from "@/components/UnlockForm";
import { NO_INDEX } from "@/lib/site";

// /p/[code]: password form for protected links (PRD FR-09, rule 7.6).
// The form reads the code from the URL (useParams), which is only known at
// request time, so it streams in inside <Suspense> (needed with cacheComponents).
export const metadata = {
  title: "Protected link · CometURL",
  robots: NO_INDEX,
};

export default function Page() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[#050B2B]" />}>
      <UnlockForm />
    </Suspense>
  );
}
