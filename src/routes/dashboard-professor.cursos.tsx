import { createFileRoute } from "@tanstack/react-router";
import { BookOpen } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { TeacherComingSoon } from "@/components/teacher/TeacherComingSoon";

export const Route = createFileRoute("/dashboard-professor/cursos")({
  component: Page,
  head: () => ({ meta: [{ title: "Cursos · PROVAZ" }, { name: "robots", content: "noindex,nofollow" }] }),
});

function Page() {
  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherLayout>
        <TeacherComingSoon
          icon={BookOpen}
          eyebrow="ENSINO"
          title="Cursos & aulas"
          accent="cyan"
          eta="Fase 2"
          description="Crie cursos organizados em módulos e aulas, com PDFs, exercícios e materiais extras. Arraste e solte para reorganizar todo o conteúdo com preview em tempo real."
          features={[
            "Criar, editar, publicar e arquivar cursos",
            "Módulos e aulas com reordenação drag-and-drop",
            "Upload de PDFs, slides e materiais complementares",
            "Editor de aulas com vídeo, texto e exercícios",
            "Prévia de aluno em tempo real",
            "Controle de acesso por turma ou plano",
          ]}
        />
      </TeacherLayout>
    </RoleGuard>
  );
}
