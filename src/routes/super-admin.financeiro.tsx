import { createFileRoute } from "@tanstack/react-router";
import { DollarSign, CreditCard, Receipt, ShieldAlert } from "lucide-react";
import { SuperAdminSection, SuperAdminCardGrid } from "@/components/super-admin/SuperAdminSection";

export const Route = createFileRoute("/super-admin/financeiro")({
  component: () => (
    <SuperAdminSection
      eyebrow="Gestão · Financeiro"
      title="Gestão financeira"
      description="MRR, assinaturas, planos, pagamentos via Stripe e auditoria de acesso premium."
      actions={[{ label: "Abrir financeiro", to: "/admin/financeiro", primary: true }]}
    >
      <SuperAdminCardGrid
        items={[
          { title: "Receita & assinaturas", description: "MRR, novos, churn e planos.", to: "/admin/financeiro", icon: <DollarSign className="w-5 h-5" /> },
          { title: "Planos & preços", description: "Configure planos, descontos e cupons.", to: "/pricing", icon: <CreditCard className="w-5 h-5" /> },
          { title: "Logs Premium", description: "Acesso e bloqueios de funcionalidades premium.", to: "/admin/premium-logs", icon: <Receipt className="w-5 h-5" /> },
          { title: "Alertas de fraude", description: "Tentativas suspeitas e bloqueios automáticos.", to: "/admin/alertas", icon: <ShieldAlert className="w-5 h-5" /> },
        ]}
      />
    </SuperAdminSection>
  ),
});
