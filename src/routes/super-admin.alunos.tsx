import { createFileRoute } from "@tanstack/react-router";
import { Users, Shield, Ban, UserPlus } from "lucide-react";
import { SuperAdminSection, SuperAdminCardGrid } from "@/components/super-admin/SuperAdminSection";

export const Route = createFileRoute("/super-admin/alunos")({
  component: () => (
    <SuperAdminSection
      eyebrow="Gestão · Alunos"
      title="Gestão de alunos"
      description="Cadastros, papéis, banimentos e assinaturas. Toda a base de alunos da Norta Academy em um só lugar."
      actions={[{ label: "Abrir lista completa", to: "/admin/usuarios", primary: true }]}
    >
      <SuperAdminCardGrid
        items={[
          { title: "Lista de alunos", description: "Buscar, filtrar, banir e editar perfis.", to: "/admin/usuarios", icon: <Users className="w-5 h-5" /> },
          { title: "Papéis e permissões", description: "Conceder ou revogar papéis (admin, professor).", to: "/admin/usuarios", icon: <Shield className="w-5 h-5" /> },
          { title: "Banimentos & moderação", description: "Bloquear contas que violem as regras.", to: "/admin/usuarios", icon: <Ban className="w-5 h-5" /> },
          { title: "Convites & indicações", description: "Acompanhe convites pendentes e indicações.", to: "/admin/usuarios", icon: <UserPlus className="w-5 h-5" /> },
        ]}
      />
    </SuperAdminSection>
  ),
});
