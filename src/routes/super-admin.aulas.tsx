import { createFileRoute } from "@tanstack/react-router";
import { PlayCircle, Video, Radio, Calendar } from "lucide-react";
import { SuperAdminSection, SuperAdminCardGrid } from "@/components/super-admin/SuperAdminSection";

export const Route = createFileRoute("/super-admin/aulas")({
  component: () => (
    <SuperAdminSection
      eyebrow="Gestão · Aulas"
      title="Gestão de aulas"
      description="Aulas ao vivo, gravações e biblioteca on-demand da Norta Academy."
      actions={[{ label: "Conteúdo & aulas", to: "/admin/conteudo", primary: true }]}
    >
      <SuperAdminCardGrid
        items={[
          { title: "Aulas ao vivo", description: "Agenda, salas ativas e participação.", to: "/lives", icon: <Radio className="w-5 h-5" /> },
          { title: "Gravações", description: "Biblioteca de gravações de lives anteriores.", to: "/admin/conteudo", icon: <Video className="w-5 h-5" /> },
          { title: "Aulas on-demand", description: "Conteúdo gravado vinculado a cursos.", to: "/admin/conteudo", icon: <PlayCircle className="w-5 h-5" /> },
          { title: "Eventos", description: "Eventos, missões temáticas e temporadas.", to: "/eventos", icon: <Calendar className="w-5 h-5" /> },
        ]}
      />
    </SuperAdminSection>
  ),
});
