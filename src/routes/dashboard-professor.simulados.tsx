import { createFileRoute } from "@tanstack/react-router";
import { FileText } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { TeacherComingSoon } from "@/components/teacher/TeacherComingSoon";

export const Route = createFileRoute("/dashboard-professor/simulados")({
  component: Page,
  head: () => ({ meta: [{ title: "Simulados · PROVAZ" }, { name: "robots", content: "noindex,nofollow" }] }),
});

function Page() {
  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherLayout>
        <TeacherComingSoon
          icon={FileText}
          eyebrow="AVALIAÇÃO"
          title="Simulados"
          accent="emerald"
          eta="Fase 2"
          description="Monte simulados completos usando o banco de questões, defina janela de aplicação e acompanhe o desempenho dos alunos em tempo real."
          features={[
            "Montagem por matéria, tópico ou seleção manual",
            "Cronômetro, embaralhamento e anti-cola",
            "Janela de aplicação por turma",
            "Correção automática + revisão manual de discursivas",
            "Ranking e análise TRI/ENEM",
            "Exportação de gabarito e boletim em PDF",
          ]}
        />
      </TeacherLayout>
    </RoleGuard>
  );
}
