import { createFileRoute } from "@tanstack/react-router";
import { AdminSection } from "@/components/admin/AdminSection";

export const Route = createFileRoute("/admin/ia")({
  component: () => <AdminSection title="IA" eyebrow="Modelos e prompts" description="Configure modelos, prompts mestres, limites e auditoria de uso." />,
});
