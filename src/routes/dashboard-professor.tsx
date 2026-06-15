import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { RoleGuard } from "@/components/RoleGuard";
import { useRoles } from "@/hooks/useRoles";
import { GraduationCap, BookOpen, PenLine, BarChart3, Users, Radio, Sparkles, ArrowRight } from "lucide-react";

const ONBOARDING_SEEN_KEY = "norta:teacher-onboarding-seen:v1";

export const Route = createFileRoute("/dashboard-professor")({
  component: TeacherDashboard,
  head: () => ({
    meta: [
      { title: "Painel do Professor · Norta Academy" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function TeacherDashboard() {
  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherContent />
    </RoleGuard>
  );
}

function TeacherContent() {
  const { user, primary } = useRoles();
  const navigate = useNavigate();

  // First-access redirect to onboarding (teachers only).
  useEffect(() => {
    if (primary !== "teacher") return;
    try {
      if (!localStorage.getItem(ONBOARDING_SEEN_KEY)) {
        localStorage.setItem(ONBOARDING_SEEN_KEY, "1");
        navigate({ to: "/dashboard-professor/boas-vindas" });
      }
    } catch {
      /* ignore */
    }
  }, [primary, navigate]);

  return (
    <main className="min-h-screen bg-[#070A14] text-white">
      <div className="max-w-6xl mx-auto px-6 py-10 space-y-8">
        <header className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 grid place-items-center">
            <GraduationCap className="w-6 h-6" />
          </div>
          <div>
            <div className="text-[11px] tracking-[0.25em] text-white/40 font-bold">
              ÁREA DO PROFESSOR
            </div>
            <h1 className="text-2xl font-display font-bold">
              Olá, {user?.email}
            </h1>
            <div className="text-xs text-emerald-400 mt-1">
              Papel ativo: {primary}
            </div>
          </div>
        </header>

        <Link
          to="/dashboard-professor/boas-vindas"
          className="group flex items-center justify-between gap-4 p-4 rounded-xl border border-emerald-400/30 bg-gradient-to-r from-emerald-500/10 via-cyan-500/10 to-fuchsia-500/10 hover:border-emerald-400/60 transition"
        >
          <div className="flex items-center gap-3">
            <Sparkles className="w-5 h-5 text-emerald-300" />
            <div>
              <div className="font-semibold text-sm">Guia de boas-vindas</div>
              <div className="text-xs text-white/60">
                Checklist de primeiro acesso para configurar sua área.
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-white/60 group-hover:translate-x-0.5 transition" />
        </Link>

        <section className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Card icon={Users} title="Minhas turmas" desc="Criar turmas e compartilhar códigos" to="/dashboard-professor/turmas" />
          <Card icon={Radio} title="Lives & Replays" desc="Agendar lives, gravar e gerar resumo IA" to="/dashboard-professor/lives" />
          <Card icon={BookOpen} title="Aulas" desc="Gerenciar trilhas e videoaulas" to="/admin/conteudo" />
          <Card icon={PenLine} title="Redações" desc="Corrigir redações enviadas" to="/admin/redacoes" />
          <Card icon={BarChart3} title="Desempenho" desc="Estatísticas e relatórios" to="/admin/analytics" />
        </section>
      </div>
    </main>
  );
}

function Card({
  icon: Icon,
  title,
  desc,
  to,
}: {
  icon: typeof BookOpen;
  title: string;
  desc: string;
  to: string;
}) {
  return (
    <Link
      to={to as never}
      className="group p-5 rounded-xl bg-white/[0.03] border border-white/5 hover:border-white/15 hover:bg-white/[0.05] transition"
    >
      <Icon className="w-5 h-5 text-fuchsia-400 mb-3" />
      <div className="font-semibold text-sm">{title}</div>
      <div className="text-xs text-white/50 mt-1">{desc}</div>
    </Link>
  );
}
