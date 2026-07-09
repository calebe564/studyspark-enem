import { createFileRoute } from "@tanstack/react-router";
import { PenSquare } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { TeacherComingSoon } from "@/components/teacher/TeacherComingSoon";

export const Route = createFileRoute("/dashboard-professor/redacoes")({
  component: Page,
  head: () => ({ meta: [{ title: "Redações · PROVAZ" }, { name: "robots", content: "noindex,nofollow" }] }),
});

function Page() {
  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherLayout>
        <TeacherComingSoon
          icon={PenSquare}
          eyebrow="AVALIAÇÃO"
          title="Redações"
          accent="rose"
          eta="Fase 2"
          description="Proponha temas, receba redações digitalizadas ou digitadas e corrija com as cinco competências do ENEM ao lado do texto do aluno."
          features={[
            "Propostas com texto motivador e critérios",
            "Envio por digitação ou foto (OCR)",
            "Correção lateral com marcações por competência",
            "Nota 0-1000 padrão ENEM com feedback",
            "Devolutiva em áudio/vídeo",
            "Pré-avaliação por IA para triagem",
          ]}
        />
      </TeacherLayout>
    </RoleGuard>
  );
}
