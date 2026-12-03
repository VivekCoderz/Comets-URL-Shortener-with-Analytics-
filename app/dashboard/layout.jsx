import DashboardNav from "@/components/DashboardNav";

// Shell for every /dashboard page: navigation + the page itself.
// proxy.js sends logged-out users to /login before any of this loads.
export default function DashboardLayout({ children }) {
  return (
    <div className="flex min-h-screen flex-1 flex-col bg-zinc-50 text-zinc-900 lg:flex-row">
      <DashboardNav />
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
    </div>
  );
}
