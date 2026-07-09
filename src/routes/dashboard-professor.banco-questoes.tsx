import { createFileRoute } from "@tanstack/react-router";
import { ClipboardList } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { TeacherComingSoon } from "@/components/teacher/TeacherComingSoon";

export const Route = createFileRoute("/dashboard-professor/banco-questoes")({
  component: Page,
  head: () => ({ meta: [{ title: "Banco de questões · PROVAZ" }, { name: "robots", content: "noindex,nofollow" }] }),
});

function Page() {
  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherLayout>
        <TeacherComingSoon
          icon={ClipboardList}
          eyebrow="AVALIAÇÃO"
          title="Banco de questões"
          accent="amber"
          eta="Fase 2"
          description="Centralize todas as suas questões com metadados de matéria, tópico, dificuldade e origem. Reutilize em simulados, listas e desafios."
          features={[
            "Criar questões objetivas e discursivas com LaTeX",
            "Tags por matéria, tópico, banca e dificuldade",
            "Importação em lote (CSV, JSON)",
            "Estatísticas de acerto e discriminação",
            "Reuso entre simulados e listas",
            "Comentários de resolução em texto/vídeo",
          ]}
        />
      </TeacherLayout>
    </RoleGuard>
  );
}
