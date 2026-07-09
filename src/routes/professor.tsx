import { createFileRoute, Navigate } from "@tanstack/react-router";
import { ProtectedRoute } from "@/components/ProtectedRoute";

export const Route = createFileRoute("/professor")({
  component: ProfessorEntry,
  head: () => ({
    meta: [
      { title: "Painel do Professor · PROVAZ" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

/**
 * Rota protegida exclusiva para professores.
 * Estudantes e usuários sem papel são redirecionados para seu dashboard.
 * O conteúdo real do painel vive em /dashboard-professor para reaproveitar
 * o layout e sub-rotas já existentes (turmas, lives, etc.).
 */
function ProfessorEntry() {
  return (
    <ProtectedRoute allow={["teacher", "admin", "super_admin"]}>
      <Navigate to="/dashboard-professor" replace />
    </ProtectedRoute>
  );
}
