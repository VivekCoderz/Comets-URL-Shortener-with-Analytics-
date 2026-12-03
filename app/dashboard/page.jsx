import OverviewDashboard from "@/components/OverviewDashboard";

// /dashboard: the profile overview (PRD section 10, FR-14).
// proxy.js already sends logged-out users to /login before this page loads.
export const metadata = { title: "Overview · CometURL" };

export default function DashboardPage() {
  return <OverviewDashboard />;
}
