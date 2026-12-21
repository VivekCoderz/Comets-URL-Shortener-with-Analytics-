import AdminOverview from "@/components/AdminOverview";

// /dashboard/admin: the team's view of the whole site (lib/admin.js).
// The numbers come from GET /api/admin/overview, which answers 404 to
// everyone who is not an admin, so this page then says "not found" too.
export const metadata = { title: "Admin · CometURL" };

export default function AdminPage() {
  return <AdminOverview />;
}
