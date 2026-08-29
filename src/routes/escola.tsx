import { createFileRoute, Outlet } from "@tanstack/react-router";
import { RoleGuard } from "@/components/RoleGuard";
import { SchoolLayout } from "@/components/layouts/SchoolLayout";

export const Route = createFileRoute("/escola")({
  component: EscolaRoute,
  head: () => ({
    meta: [{ title: "Painel Escolar · PROVAZ" }, { name: "robots", content: "noindex,nofollow" }],
  }),
});

function EscolaRoute() {
  return (
    <RoleGuard allow={["school_director"]} unauthorizedPath="/dashboard">
      <SchoolLayout>
        <Outlet />
      </SchoolLayout>
    </RoleGuard>
  );
}
