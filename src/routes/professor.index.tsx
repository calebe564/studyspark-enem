import { createFileRoute, Navigate } from "@tanstack/react-router";
import { ProtectedRoute } from "@/components/ProtectedRoute";

export const Route = createFileRoute("/professor/")({
  component: ProfessorEntry,
  head: () => ({
    meta: [
      { title: "Painel do Professor · PROVAZ" },
      { name: "description", content: "Acesse o painel do professor PROVAZ." },
      { property: "og:title", content: "Painel do Professor · PROVAZ" },
      { property: "og:description", content: "Acesse o painel do professor PROVAZ." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function ProfessorEntry() {
  return (
    <ProtectedRoute allow={["teacher", "admin", "super_admin"]}>
      <Navigate to="/dashboard-professor" replace />
    </ProtectedRoute>
  );
}