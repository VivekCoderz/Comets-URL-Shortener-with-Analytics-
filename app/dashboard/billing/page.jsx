import PlanPicker from "@/components/PlanPicker";

// /dashboard/billing: see and switch your plan (PRD FR-15).
export const metadata = { title: "Plan & billing · CometURL" };

export default function BillingPage() {
  return (
    <div className="flex max-w-4xl flex-col gap-5">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Plan &amp; billing</h1>
        <p className="text-sm text-zinc-500">Your limits change the moment you switch.</p>
      </header>
      <PlanPicker />
    </div>
  );
}
