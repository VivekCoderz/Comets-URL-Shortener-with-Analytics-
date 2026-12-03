import Link from "next/link";
import PlanPicker from "@/components/PlanPicker";

// /pricing: Free vs Pro (PRD section 10, FR-15).
export const metadata = {
  title: "Pricing · Comets",
  description: "Free and Pro plans for Comets short links, QR codes and analytics.",
};

export default function PricingPage() {
  return (
    <div className="relative flex flex-1 flex-col overflow-hidden bg-[#0b1020] text-white">
      <div className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-violet-600/30 blur-3xl" />
      <div className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-cyan-500/25 blur-3xl" />

      <header className="relative mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
          <span className="relative block h-7 w-7 rounded-lg bg-linear-to-br from-violet-500 to-cyan-500">
            <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-white" />
          </span>
          Comets
        </Link>
        <nav className="flex gap-3 text-sm font-medium">
          <Link href="/docs" className="rounded-lg px-3 py-2 text-zinc-300 hover:text-white">
            API docs
          </Link>
          <Link href="/dashboard" className="rounded-lg border border-white/30 px-4 py-2 hover:bg-white/10">
            Dashboard
          </Link>
        </nav>
      </header>

      <main className="relative mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-12">
        <div className="text-center">
          <h1 className="text-4xl font-bold tracking-tight">Simple pricing</h1>
          <p className="mt-2 text-zinc-300">Start free. Upgrade when your links take off.</p>
        </div>
        <PlanPicker dark />
      </main>
    </div>
  );
}
