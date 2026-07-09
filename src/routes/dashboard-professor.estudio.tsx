import { createFileRoute } from "@tanstack/react-router";
import { Video } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { TeacherComingSoon } from "@/components/teacher/TeacherComingSoon";

export const Route = createFileRoute("/dashboard-professor/estudio")({
  component: Page,
  head: () => ({ meta: [{ title: "Estúdio · PROVAZ" }, { name: "robots", content: "noindex,nofollow" }] }),
});

function Page() {
  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherLayout>
        <TeacherComingSoon
          icon={Video}
          eyebrow="ENSINO"
          title="Estúdio de gravação"
          accent="violet"
          eta="Fase 3"
          description="Grave aulas diretamente do navegador em qualidade HD e envie ao storage automaticamente. Sem software externo, sem configuração — só apertar rec."
          features={[
            "Gravação webcam + tela em WebM/MP4",
            "Marcador de capítulos durante a gravação",
            "Upload automático para o storage de aulas",
            "Corte rápido de início/fim",
            "Miniatura gerada automaticamente",
            "Publicação direta como replay ou aula de curso",
          ]}
        />
      </TeacherLayout>
    </RoleGuard>
  );
}
