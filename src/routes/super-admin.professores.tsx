import { createFileRoute } from "@tanstack/react-router";
import { GraduationCap, FileCheck, Shield, Star } from "lucide-react";
import { SuperAdminSection, SuperAdminCardGrid } from "@/components/super-admin/SuperAdminSection";

export const Route = createFileRoute("/super-admin/professores")({
  component: () => (
    <SuperAdminSection
      eyebrow="Gestão · Professores"
      title="Gestão de professores"
      description="Professores aprovados, status, perfis públicos e auditoria de atividade docente."
      actions={[
        { label: "Painel de professores", to: "/admin/professores", primary: true },
        { label: "Aprovar candidaturas", to: "/super-admin/solicitacoes-professores" },
      ]}
    >
      <SuperAdminCardGrid
        items={[
          { title: "Professores ativos", description: "Lista completa com status e métricas.", to: "/admin/professores", icon: <GraduationCap className="w-5 h-5" /> },
          { title: "Solicitações pendentes", description: "Aprovar, rejeitar ou pedir mais informações.", to: "/super-admin/solicitacoes-professores", icon: <FileCheck className="w-5 h-5" /> },
          { title: "Permissões", description: "Conceder papel de professor a um usuário existente.", to: "/admin/usuarios", icon: <Shield className="w-5 h-5" /> },
          { title: "Destaques & reviews", description: "Avaliações públicas e destaque na plataforma.", to: "/admin/professores", icon: <Star className="w-5 h-5" /> },
        ]}
      />
    </SuperAdminSection>
  ),
});
