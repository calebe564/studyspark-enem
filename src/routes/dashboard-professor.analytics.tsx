import { createFileRoute } from "@tanstack/react-router";
import { BarChart3 } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { TeacherComingSoon } from "@/components/teacher/TeacherComingSoon";

export const Route = createFileRoute("/dashboard-professor/analytics")({
  component: Page,
  head: () => ({ meta: [{ title: "Analytics · PROVAZ" }, { name: "robots", content: "noindex,nofollow" }] }),
});

function Page() {
  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherLayout>
        <TeacherComingSoon
          icon={BarChart3}
          eyebrow="CRESCIMENTO"
          title="Analytics do professor"
          accent="cyan"
          eta="Fase 3"
          description="Métricas profundas por turma, aula e aluno. Veja onde os alunos param, quem está em risco e qual conteúdo performa melhor."
          features={[
            "Retenção por aula, curso e turma",
            "Alunos em risco (queda de engajamento)",
            "Heatmap de visualização por aula",
            "Comparativo de coortes",
            "Funil de simulado (inscritos → concluídos → aprovados)",
            "Export CSV/Excel e relatórios agendados",
          ]}
        />
      </TeacherLayout>
    </RoleGuard>
  );
}
