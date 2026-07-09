import { createFileRoute } from "@tanstack/react-router";
import { FolderOpen } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { TeacherComingSoon } from "@/components/teacher/TeacherComingSoon";

export const Route = createFileRoute("/dashboard-professor/arquivos")({
  component: Page,
  head: () => ({ meta: [{ title: "Arquivos · PROVAZ" }, { name: "robots", content: "noindex,nofollow" }] }),
});

function Page() {
  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherLayout>
        <TeacherComingSoon
          icon={FolderOpen}
          eyebrow="FERRAMENTAS"
          title="Central de arquivos"
          accent="amber"
          eta="Fase 3"
          description="Todos os PDFs, slides, vídeos e imagens que você usa nas aulas em um só lugar, com pastas por curso e busca instantânea."
          features={[
            "Pastas por curso, turma e ano letivo",
            "Upload por arrastar-e-soltar",
            "Preview em navegador (PDF, imagem, vídeo)",
            "Compartilhamento por link com expiração",
            "Versionamento de arquivos",
            "Cota generosa e compressão automática",
          ]}
        />
      </TeacherLayout>
    </RoleGuard>
  );
}
