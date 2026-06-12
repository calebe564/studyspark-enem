import { createFileRoute } from "@tanstack/react-router";
import { FileCheck, Clock, CheckCircle2, XCircle } from "lucide-react";
import { SuperAdminSection, SuperAdminCardGrid } from "@/components/super-admin/SuperAdminSection";

export const Route = createFileRoute("/super-admin/solicitacoes-professores")({
  component: () => (
    <SuperAdminSection
      eyebrow="Gestão · Candidaturas"
      title="Solicitações de professores"
      description="Analise candidaturas docentes, aprove novos professores ou recuse com justificativa."
      actions={[{ label: "Abrir candidaturas", to: "/admin/professores", primary: true }]}
    >
      <SuperAdminCardGrid
        items={[
          { title: "Pendentes", description: "Solicitações aguardando análise.", to: "/admin/professores", icon: <Clock className="w-5 h-5" /> },
          { title: "Aprovadas", description: "Professores aprovados recentemente.", to: "/admin/professores", icon: <CheckCircle2 className="w-5 h-5" /> },
          { title: "Rejeitadas / suspensas", description: "Histórico de candidaturas não aprovadas.", to: "/admin/professores", icon: <XCircle className="w-5 h-5" /> },
          { title: "Documentos & comprovantes", description: "Arquivos enviados pelos candidatos.", to: "/admin/professores", icon: <FileCheck className="w-5 h-5" /> },
        ]}
      />
    </SuperAdminSection>
  ),
});
