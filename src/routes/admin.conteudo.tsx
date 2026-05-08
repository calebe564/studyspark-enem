import { createFileRoute } from "@tanstack/react-router";
import { AdminSection } from "@/components/admin/AdminSection";

export const Route = createFileRoute("/admin/conteudo")({
  component: () => <AdminSection title="Conteúdo" eyebrow="Catálogo de aulas" description="Crie e edite aulas, módulos, trilhas e materiais complementares." />,
});
