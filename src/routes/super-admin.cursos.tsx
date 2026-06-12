import { createFileRoute } from "@tanstack/react-router";
import { BookOpen, FileText, Layers, PenLine } from "lucide-react";
import { SuperAdminSection, SuperAdminCardGrid } from "@/components/super-admin/SuperAdminSection";

export const Route = createFileRoute("/super-admin/cursos")({
  component: () => (
    <SuperAdminSection
      eyebrow="Gestão · Cursos"
      title="Gestão de cursos"
      description="Catálogo, publicação, temas e curadoria de todo o conteúdo educacional da plataforma."
      actions={[{ label: "Abrir conteúdo", to: "/admin/conteudo", primary: true }]}
    >
      <SuperAdminCardGrid
        items={[
          { title: "Catálogo de cursos", description: "Listar, criar e organizar cursos.", to: "/admin/conteudo", icon: <BookOpen className="w-5 h-5" /> },
          { title: "Simulados", description: "Banco de questões, simulados e temas.", to: "/admin/simulados", icon: <FileText className="w-5 h-5" /> },
          { title: "Trilhas & módulos", description: "Estrutura curricular e progressão.", to: "/admin/conteudo", icon: <Layers className="w-5 h-5" /> },
          { title: "Redações", description: "Temas, correção e devolutiva por IA.", to: "/admin/redacoes", icon: <PenLine className="w-5 h-5" /> },
        ]}
      />
    </SuperAdminSection>
  ),
});
