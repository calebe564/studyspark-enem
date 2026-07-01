import type { ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  GraduationCap, Users, Radio, Sparkles, LogOut, ChevronRight, BookOpen,
} from "lucide-react";
import { NortaAcademyIcon } from "@/components/Logo";
import { useRoles } from "@/hooks/useRoles";
import { supabase } from "@/integrations/supabase/client";

/**
 * TeacherLayout — shell EXCLUSIVO da área do professor.
 *
 * Regra de separação:
 * - Não importa Navbar do aluno nem AdminLayout.
 * - Sidebar e topbar próprios, com identidade visual emerald/cyan
 *   (admin usa fuchsia/violet; aluno usa o tema principal claro).
 * - Apenas rotas /dashboard-professor/* aparecem. Professores NÃO
 *   navegam para /admin/* a partir deste shell.
 */

type NavItem = { to: string; label: string; icon: typeof GraduationCap; exact?: boolean };

const TEACHER_NAV: NavItem[] = [
  { to: "/dashboard-professor", label: "Painel", icon: GraduationCap, exact: true },
  { to: "/dashboard-professor/boas-vindas", label: "Boas-vindas", icon: Sparkles },
  { to: "/dashboard-professor/turmas", label: "Minhas turmas", icon: Users },
  { to: "/dashboard-professor/lives", label: "Lives & Replays", icon: Radio },
];

export function TeacherLayout({ children }: { children: ReactNode }) {
  const { user, primary } = useRoles();
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });

  return (
    <div className="min-h-screen bg-[#070A14] text-white antialiased flex">
      <aside className="w-64 shrink-0 border-r border-white/5 bg-gradient-to-b from-[#06120F] to-[#070A14] flex flex-col">
        <div className="px-5 py-5 border-b border-white/5 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 grid place-items-center shadow-[0_0_24px_rgba(16,185,129,0.35)]">
            <GraduationCap className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="text-[10px] tracking-[0.25em] text-white/40 font-bold">NORTA</div>
            <div className="font-display font-bold text-sm">Área do Professor</div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
          {TEACHER_NAV.map((item) => {
            const active = item.exact ? path === item.to : path.startsWith(item.to);
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to as never}
                className={`group flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all ${
                  active
                    ? "bg-white/[0.06] text-white border border-emerald-400/20"
                    : "text-white/55 hover:text-white hover:bg-white/[0.03]"
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? "text-emerald-300" : ""}`} />
                <span className="font-medium">{item.label}</span>
                {active && <ChevronRight className="w-3.5 h-3.5 ml-auto text-white/40" />}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/5">
          <div className="flex items-center gap-3 p-2.5 rounded-lg bg-white/[0.03] border border-white/5">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-400 to-cyan-500 grid place-items-center text-[11px] font-bold">
              {user?.email?.[0]?.toUpperCase() ?? "P"}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium truncate">{user?.email ?? "Professor"}</div>
              <div className="text-[10px] text-emerald-400 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                {primary ?? "teacher"} · ativo
              </div>
            </div>
            <button
              onClick={async () => {
                await supabase.auth.signOut();
                navigate({ to: "/auth" });
              }}
              className="text-white/50 hover:text-white p-1.5 rounded-md hover:bg-white/5"
              aria-label="Sair"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 border-b border-white/5 bg-[#0B1410]/80 backdrop-blur px-6 flex items-center gap-4">
          <div className="flex items-center gap-2 text-xs text-white/40">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Professor</span>
            <ChevronRight className="w-3 h-3" />
            <span className="text-white/80 font-medium">
              {TEACHER_NAV.find((n) => (n.exact ? path === n.to : path.startsWith(n.to)))?.label ?? "Painel"}
            </span>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
