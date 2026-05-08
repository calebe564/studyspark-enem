import { createFileRoute } from "@tanstack/react-router";
import { AdminSection } from "@/components/admin/AdminSection";

export const Route = createFileRoute("/admin/usuarios")({
  component: () => <AdminSection title="Usuários" eyebrow="Gestão de alunos" description="Visualize, busque, suspenda e atribua planos a qualquer usuário da plataforma." />,
});
