import { createFileRoute, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAdmin } from "@/hooks/useAdmin";
import { AdminLayout } from "@/components/layouts/AdminLayout";

export const Route = createFileRoute("/admin")({
  component: AdminRoute,
  head: () => ({
    meta: [
      { title: "Admin · Norta Academy" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function AdminRoute() {
  const { user, isAdmin, loading } = useAdmin();
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    if (loading) return;
    if (!user || !isAdmin) {
      navigate({ to: "/admin/login", search: { redirect: path } as never, replace: true });
    }
  }, [user, isAdmin, loading, navigate, path]);

  return (
    <AdminLayout>
      <Outlet />
    </AdminLayout>
  );
}
