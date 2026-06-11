import { createFileRoute, Navigate } from "@tanstack/react-router";
import { RoleGuard } from "@/components/RoleGuard";

export const Route = createFileRoute("/dashboard-aluno")({
  component: StudentDashboardRedirect,
  head: () => ({ meta: [{ title: "Painel do Aluno · Norta Academy" }] }),
});

function StudentDashboardRedirect() {
  // Aluno usa o dashboard principal já existente.
  return (
    <RoleGuard allow={["super_admin", "admin", "teacher", "student"]}>
      <Navigate to="/dashboard" replace />
    </RoleGuard>
  );
}
