import { createFileRoute } from "@tanstack/react-router";
import { Calendar } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { TeacherComingSoon } from "@/components/teacher/TeacherComingSoon";

export const Route = createFileRoute("/dashboard-professor/calendario")({
  component: Page,
  head: () => ({ meta: [{ title: "Calendário · PROVAZ" }, { name: "robots", content: "noindex,nofollow" }] }),
});

function Page() {
  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherLayout>
        <TeacherComingSoon
          icon={Calendar}
          eyebrow="FERRAMENTAS"
          title="Calendário"
          accent="emerald"
          eta="Fase 3"
          description="Todas as suas lives, prazos de redação e janelas de simulado em um único calendário — com sincronização Google Calendar."
          features={[
            "Visualização mês, semana e agenda",
            "Sincronização com Google Calendar",
            "Convites automáticos por turma",
            "Lembretes por push e e-mail",
            "Bloqueio de horários indisponíveis",
            "Exportação iCal",
          ]}
        />
      </TeacherLayout>
    </RoleGuard>
  );
}
