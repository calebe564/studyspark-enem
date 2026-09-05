import { createFileRoute } from "@tanstack/react-router";
import { Settings, Sparkles, ShieldCheck, Bell } from "lucide-react";
import { SuperAdminSection, SuperAdminCardGrid } from "@/components/super-admin/SuperAdminSection";
import { AccountDangerZone } from "@/components/AccountDangerZone";

export const Route = createFileRoute("/super-admin/configuracoes")({
  component: () => (
    <SuperAdminSection
      eyebrow="Plataforma · Configurações"
      title="Configurações da plataforma"
      description="Parâmetros globais, integrações, IA, segurança e notificações da PROVAZ."
      actions={[{ label: "Abrir configurações", to: "/admin/configuracoes", primary: true }]}
    >
      <SuperAdminCardGrid
        items={[
          { title: "Configurações gerais", description: "Branding, identidade e parâmetros globais.", to: "/admin/configuracoes", icon: <Settings className="w-5 h-5" /> },
          { title: "IA · Modelos & prompts", description: "Modelos, limites e auditoria de uso.", to: "/admin/ia", icon: <Sparkles className="w-5 h-5" /> },
          { title: "Segurança", description: "Políticas, RLS, papéis e bloqueios.", to: "/admin/seguranca", icon: <ShieldCheck className="w-5 h-5" /> },
          { title: "Alertas & notificações", description: "Regras de envio e canais ativos.", to: "/admin/alertas", icon: <Bell className="w-5 h-5" /> },
        ]}
      />
      <div className="mt-6">
        <AccountDangerZone />
      </div>
    </SuperAdminSection>
  ),
});
