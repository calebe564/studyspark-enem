import { createFileRoute, Navigate } from "@tanstack/react-router";
import { RoleGuard } from "@/components/RoleGuard";

export const Route = createFileRoute("/dashboard-admin")({
  component: AdminDashboardRedirect,
  head: () => ({
    meta: [
      { title: "Painel Admin · Norta Academy" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function AdminDashboardRedirect() {
  return (
    <RoleGuard
      allow={["super_admin", "admin"]}
      loginPath="/admin/login"
    >
      <Navigate to="/admin" replace />
    </RoleGuard>
  );
}
