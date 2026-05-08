import { createFileRoute } from "@tanstack/react-router";
import { AdminSection } from "@/components/admin/AdminSection";

export const Route = createFileRoute("/admin/comunidade")({
  component: () => <AdminSection title="Comunidade" eyebrow="Fórum e moderação" description="Modere posts, denúncias, banimentos e destaques." />,
});
