import { createFileRoute } from "@tanstack/react-router";
import { AdminSection } from "@/components/admin/AdminSection";

export const Route = createFileRoute("/admin/financeiro")({
  component: () => <AdminSection title="Financeiro" eyebrow="Receita e assinaturas" description="Acompanhe MRR, churn, reembolsos, cupons e gateway." />,
});
