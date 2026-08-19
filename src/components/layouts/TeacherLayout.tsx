import { useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import {
  GraduationCap, Users, Radio, Sparkles, LogOut, ChevronRight, BookOpen,
  Menu, X, Search, Bell, Command, LayoutDashboard, ClipboardList, FileText,
  PenSquare, BarChart3, MessagesSquare, Video, Calendar, FolderOpen, Bot, Settings,
} from "lucide-react";
import { PROVAZIcon } from "@/components/Logo";
import { useRoles } from "@/hooks/useRoles";
import { supabase } from "@/integrations/supabase/client";

/**
 * TeacherLayout - shell EXCLUSIVO da área do professor (PROVAZ).
 *
 * Fase 1 premium:
 *  - Sidebar fixa com grupos (Painel · Ensino · Avaliação · Crescimento · Ferramentas).
 *  - Topbar com busca global (⌘K stub), notificações, avatar.
 *  - Drawer mobile (md-).
 *  - Identidade emerald/cyan preservada, isolada de admin/aluno.
 */

type NavItem = {
  to: string;
  label: string;
  icon: typeof GraduationCap;
  exact?: boolean;
  soon?: boolean;
};
type NavGroup = { title: string; items: NavItem[] };

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Painel",
    items: [
      { to: "/dashboard-professor", label: "Visão geral", icon: LayoutDashboard, exact: true },
      { to: "/dashboard-professor/boas-vindas", label: "Boas-vindas", icon: Sparkles },
    ],
  },
  {
    title: "Ensino",
    items: [
      { to: "/dashboard-professor/turmas", label: "Minhas turmas", icon: Users },
      { to: "/dashboard-professor/alunos", label: "Alunos", icon: Users },
      { to: "/dashboard-professor/cursos", label: "Cursos & aulas", icon: BookOpen },
      { to: "/dashboard-professor/lives", label: "Lives & Replays", icon: Radio },
      { to: "/dashboard-professor/estudio", label: "Estúdio", icon: Video },
    ],
  },
  {
    title: "Avaliação",
    items: [
      { to: "/dashboard-professor/banco-questoes", label: "Banco de questões", icon: ClipboardList },
      { to: "/dashboard-professor/simulados", label: "Simulados", icon: FileText },
      { to: "/dashboard-professor/redacoes", label: "Correções", icon: PenSquare },
    ],
  },
  {
    title: "Crescimento",
    items: [
      { to: "/dashboard-professor/analytics", label: "Analytics", icon: BarChart3 },
      { to: "/dashboard-professor/comunicacao", label: "Comunicados", icon: MessagesSquare },
      { to: "/dashboard-professor/mensagens", label: "Mensagens", icon: MessagesSquare },
      { to: "/dashboard-professor/avaliacoes", label: "Avaliações", icon: Sparkles },
    ],
  },
  {
    title: "Monetização",
    items: [
      { to: "/dashboard-professor/financeiro", label: "Financeiro", icon: BarChart3 },
      { to: "/dashboard-professor/marketplace", label: "Marketplace", icon: BarChart3 },
    ],
  },
  {
    title: "Ferramentas",
    items: [
      { to: "/dashboard-professor/calendario", label: "Agenda", icon: Calendar },
      { to: "/dashboard-professor/arquivos", label: "Arquivos", icon: FolderOpen },
      { to: "/dashboard-professor/certificados", label: "Certificados", icon: GraduationCap },
      { to: "/dashboard-professor/ia", label: "IA para professores", icon: Bot },
      { to: "/dashboard-professor/configuracoes", label: "Configurações", icon: Settings },
    ],
  },
];

const ALL_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export function TeacherLayout({ children }: { children: ReactNode }) {
  const { user, primary } = useRoles();
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeItem =
    ALL_ITEMS.find((n) => (n.exact ? path === n.to : n.to !== "/dashboard-professor" && path.startsWith(n.to))) ??
    ALL_ITEMS[0];

  const SidebarBody = (
    <>
      <div className="px-5 py-5 border-b border-white/5 flex items-center gap-3">
        <PROVAZIcon size={44} imgClassName="!w-11 !h-11" />
        <div className="min-w-0">
          <div className="text-[10px] tracking-[0.25em] text-white/40 font-bold">PROVAZ</div>
          <div className="font-display font-bold text-sm">Área do Professor</div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5 scrollbar-none">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            <div className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-white/30">
              {group.title}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = item.exact ? path === item.to : path === item.to || path.startsWith(item.to + "/");
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to as never}
                    onClick={() => setMobileOpen(false)}
                    className={`group flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all ${
                      active
                        ? "bg-white/[0.06] text-white border border-emerald-400/20 shadow-[inset_0_0_0_1px_rgba(52,211,153,0.05)]"
                        : "text-white/55 hover:text-white hover:bg-white/[0.03] border border-transparent"
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? "text-emerald-300" : ""}`} />
                    <span className="font-medium truncate">{item.label}</span>
                    {item.soon && (
                      <span className="ml-auto text-[9px] font-bold px-1.5 py-0.5 rounded bg-white/5 text-white/40 border border-white/10">
                        SOON
                      </span>
                    )}
                    {active && !item.soon && <ChevronRight className="w-3.5 h-3.5 ml-auto text-white/40" />}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-white/5">
        <div className="flex items-center gap-3 p-2.5 rounded-lg bg-white/[0.03] border border-white/5">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-400 to-cyan-500 grid place-items-center text-[11px] font-bold text-black">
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
    </>
  );

  return (
    <div className="min-h-screen bg-[#070A14] text-white antialiased flex">
      {/* Sidebar desktop */}
      <aside className="hidden md:flex w-64 shrink-0 border-r border-white/5 bg-gradient-to-b from-[#06120F] to-[#070A14] flex-col sticky top-0 h-screen">
        {SidebarBody}
      </aside>

      {/* Drawer mobile */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="md:hidden fixed inset-0 bg-black/70 z-40"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: "spring", stiffness: 300, damping: 32 }}
              className="md:hidden fixed left-0 top-0 bottom-0 w-72 z-50 border-r border-white/5 bg-[#06120F] flex flex-col"
            >
              <button
                onClick={() => setMobileOpen(false)}
                className="absolute top-3 right-3 p-1.5 rounded-md hover:bg-white/5 z-10"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
              {SidebarBody}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Topbar */}
        <header className="h-14 sticky top-0 z-30 border-b border-white/5 bg-[#0B1410]/85 backdrop-blur px-4 sm:px-6 flex items-center gap-3">
          <button
            onClick={() => setMobileOpen(true)}
            className="md:hidden p-2 -ml-2 rounded-md hover:bg-white/5"
            aria-label="Abrir menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="hidden sm:flex items-center gap-2 text-xs text-white/40 min-w-0">
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>Professor</span>
            <ChevronRight className="w-3 h-3" />
            <span className="text-white/80 font-medium truncate">{activeItem?.label ?? "Painel"}</span>
          </div>

          <div className="flex-1" />

          <div
            className="hidden md:flex items-center gap-2 px-3 h-8 rounded-lg bg-white/[0.03] border border-dashed border-white/10 text-xs text-white/35 cursor-not-allowed select-none"
            title="Busca global - em breve"
            aria-disabled="true"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Buscar…</span>
            <span className="ml-3 inline-flex items-center px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[9px] font-bold uppercase tracking-wider">
              Em breve
            </span>
            <span className="sr-only">
              <Command className="w-2.5 h-2.5" />
            </span>
          </div>

          <div
            className="relative p-2 rounded-lg text-white/30 cursor-not-allowed select-none"
            title="Notificações - em breve"
            aria-disabled="true"
          >
            <Bell className="w-4 h-4" />
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
