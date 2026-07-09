import { createFileRoute } from "@tanstack/react-router";
import { Bot } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { TeacherComingSoon } from "@/components/teacher/TeacherComingSoon";

export const Route = createFileRoute("/dashboard-professor/ia")({
  component: Page,
  head: () => ({ meta: [{ title: "IA para professores · PROVAZ" }, { name: "robots", content: "noindex,nofollow" }] }),
});

function Page() {
  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherLayout>
        <TeacherComingSoon
          icon={Bot}
          eyebrow="FERRAMENTAS"
          title="IA para professores"
          accent="violet"
          eta="Fase 4"
          description="Um copiloto que gera questões, planos de aula, resumos e correções — treinado para o padrão PROVAZ e o ENEM."
          features={[
            "Gerar questões a partir de um tópico ou texto",
            "Sugerir plano de aula completo",
            "Resumir aula gravada em pontos-chave",
            "Pré-correção de redações com feedback",
            "Reescrever explicações em linguagem simples",
            "Alertas de conteúdo com baixo desempenho",
          ]}
        />
      </TeacherLayout>
    </RoleGuard>
  );
}
