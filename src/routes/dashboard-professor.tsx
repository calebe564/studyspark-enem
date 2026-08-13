import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/dashboard-professor")({
  component: TeacherSection,
  head: () => ({
    meta: [
      { title: "Painel do Professor · PROVAZ" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

/**
 * Rota-pai da área do professor: apenas um contêiner de rotas.
 * Cada rota filha aplica seu próprio RoleGuard + TeacherLayout.
 */
function TeacherSection() {
  return <Outlet />;
}
