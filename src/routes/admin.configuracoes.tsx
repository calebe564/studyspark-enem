import { createFileRoute } from "@tanstack/react-router";
import { AdminSection } from "@/components/admin/AdminSection";

export const Route = createFileRoute("/admin/configuracoes")({
  component: () => <AdminSection title="Configurações" eyebrow="Plataforma e marca" description="Tokens, integrações, webhooks, branding e equipe." />,
});
