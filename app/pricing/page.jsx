import Breadcrumbs from "@/components/Breadcrumbs";
import PlanPicker from "@/components/PlanPicker";
import SiteHeader from "@/components/SiteHeader";
import { Footer } from "@/components/home/LandingSections";
import { pageMetadata } from "@/lib/site";

// /pricing: Free, Pro and Business (PRD section 10, FR-15).
export const metadata = pageMetadata({
  title: "Pricing: Free, Pro and Business Plans · CometURL",
  description: "Free, Pro and Business plans for CometURL short links, QR codes and analytics, in rupees. Start free, no credit card needed.",
  path: "/pricing",
});

export default function PricingPage() {
  return (
    <div className="relative flex flex-1 flex-col overflow-x-clip bg-[#050B2B] text-white">
      <div className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-orange-600/30 blur-3xl" />
      <div className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-blue-600/25 blur-3xl" />

      <SiteHeader dark />

      <main className="relative mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-12">
        <Breadcrumbs
          items={[
            { name: "Home", path: "/" },
            { name: "Pricing", path: "/pricing" },
          ]}
        />
        <div className="text-center">
          <h1 className="text-4xl font-bold tracking-tight">Simple pricing</h1>
          <p className="mt-2 text-zinc-300">
            Start free. Upgrade when your links take off.
          </p>
        </div>
        <PlanPicker dark />
      </main>
      <Footer />
    </div>
  );
}
