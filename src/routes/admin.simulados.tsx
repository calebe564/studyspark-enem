import { createFileRoute } from "@tanstack/react-router";
import { AdminSection } from "@/components/admin/AdminSection";

export const Route = createFileRoute("/admin/simulados")({
  component: () => <AdminSection title="Simulados" eyebrow="Banco de simulados" description="Construa e publique simulados ENEM, vestibulares e diagnósticos." />,
});
