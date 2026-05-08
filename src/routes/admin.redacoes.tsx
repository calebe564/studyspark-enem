import { createFileRoute } from "@tanstack/react-router";
import { AdminSection } from "@/components/admin/AdminSection";

export const Route = createFileRoute("/admin/redacoes")({
  component: () => <AdminSection title="Redações" eyebrow="Correção e temas" description="Gerencie temas, correções automáticas com IA e devolutivas." />,
});
