import { createFileRoute } from "@tanstack/react-router";
import { MessagesSquare } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { TeacherComingSoon } from "@/components/teacher/TeacherComingSoon";

export const Route = createFileRoute("/dashboard-professor/comunicacao")({
  component: Page,
  head: () => ({ meta: [{ title: "Comunicação · PROVAZ" }, { name: "robots", content: "noindex,nofollow" }] }),
});

function Page() {
  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherLayout>
        <TeacherComingSoon
          icon={MessagesSquare}
          eyebrow="CRESCIMENTO"
          title="Comunicação"
          accent="violet"
          eta="Fase 3"
          description="Fale com sua turma sem sair da plataforma: avisos, mensagens diretas e campanhas segmentadas por engajamento."
          features={[
            "Avisos fixados na turma",
            "Mensagens diretas 1:1 com o aluno",
            "Campanhas por segmento (inativos, top, novos)",
            "Templates de boas-vindas e reengajamento",
            "Push, e-mail e in-app unificados",
            "Métricas de abertura e resposta",
          ]}
        />
      </TeacherLayout>
    </RoleGuard>
  );
}
