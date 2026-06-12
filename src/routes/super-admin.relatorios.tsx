import { createFileRoute } from "@tanstack/react-router";
import { BarChart3, TrendingUp, ShieldCheck, Activity } from "lucide-react";
import { SuperAdminSection, SuperAdminCardGrid } from "@/components/super-admin/SuperAdminSection";

export const Route = createFileRoute("/super-admin/relatorios")({
  component: () => (
    <SuperAdminSection
      eyebrow="Inteligência · Relatórios"
      title="Relatórios gerais"
      description="Métricas consolidadas, auditoria de acessos e saúde geral da plataforma."
      actions={[{ label: "Abrir analytics", to: "/admin/analytics", primary: true }]}
    >
      <SuperAdminCardGrid
        items={[
          { title: "Analytics geral", description: "Tráfego, conversão e engajamento.", to: "/admin/analytics", icon: <BarChart3 className="w-5 h-5" /> },
          { title: "Crescimento & funil", description: "Cadastros, ativação e churn.", to: "/admin/analytics", icon: <TrendingUp className="w-5 h-5" /> },
          { title: "Auditoria de segurança", description: "Logs de acesso admin e tentativas suspeitas.", to: "/admin/seguranca", icon: <ShieldCheck className="w-5 h-5" /> },
          { title: "Atividade em tempo real", description: "Usuários ativos e operações em curso.", to: "/admin/analytics", icon: <Activity className="w-5 h-5" /> },
        ]}
      />
    </SuperAdminSection>
  ),
});
