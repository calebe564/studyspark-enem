import { createFileRoute } from "@tanstack/react-router";
import { AdminSection } from "@/components/admin/AdminSection";

export const Route = createFileRoute("/admin/analytics")({
  component: () => <AdminSection title="Analytics" eyebrow="Inteligência da plataforma" description="Funil completo, retenção por coorte, eventos e LTV." />,
});
