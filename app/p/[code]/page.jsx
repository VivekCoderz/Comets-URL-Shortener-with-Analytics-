import { Suspense } from "react";
import UnlockForm from "@/components/UnlockForm";

// /p/[code]: password form for protected links (PRD FR-09, rule 7.6).
// The form reads the code from the URL (useParams), which is only known at
// request time, so it streams in inside <Suspense> (needed with cacheComponents).
export const metadata = { title: "Protected link · Comets", robots: { index: false } };

export default function Page() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[#0b1020]" />}>
      <UnlockForm />
    </Suspense>
  );
}
