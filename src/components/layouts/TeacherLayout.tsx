import { useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import {
  GraduationCap, Users, Radio, Sparkles, LogOut, ChevronRight, BookOpen,
  Menu, X, Search, Command, LayoutDashboard, ClipboardList, FileText,
  PenSquare, BarChart3, MessagesSquare, Video, Calendar, FolderOpen, Bot, Settings,
} from "lucide-react";
import { PROVAZIcon } from "@/components/Logo";
import { useRoles } from "@/hooks/useRoles";
import { supabase } from "@/integrations/supabase/client";
import { NotificationBell } from "@/components/NotificationBell";
import { TeacherSearchPalette } from "@/components/teacher/TeacherSearchPalette";

/**
 * TeacherLayout - shell EXCLUSIVO da área do professor (PROVAZ).
 *
 * Fase 1 premium:
 *  - Sidebar fixa com grupos (Painel · Ensino · Avaliação · Crescimento · Ferramentas).
 *  - Topbar com busca global (⌘K, real) e notificações reais.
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
      { to: "/dashboard-professor/atividades", label: "Atividades", icon: ClipboardList },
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
  const [searchOpen, setSearchOpen] = useState(false);

  const activeItem =
    ALL_ITEMS.find((n) => (n.exact ? path === n.to : n.to !== "/dashboard-professor" && path.startsWith(n.to))) ??
    ALL_ITEMS[0];

  const SidebarBody = (
    <>
      <div className="px-5 py-5 border-b border-[var(--con-line)] flex items-center gap-3">
        <PROVAZIcon size={44} imgClassName="!w-11 !h-11" />
        <div className="min-w-0">
          <div className="text-[10px] tracking-[0.25em] text-[var(--con-ink-3)] font-bold">PROVAZ</div>
          <div className="console-brand font-display text-sm">Área do Professor</div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5 scrollbar-none">
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            <div className="console-group-label px-3 mb-1.5">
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
                    className="console-nav-item"
                    data-active={active}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                    {item.soon && (
                      <span className="ml-auto text-[9px] font-bold px-1.5 py-0.5 rounded bg-[var(--con-surface-2)] text-[var(--con-ink-3)] border border-[var(--con-line)]">
                        SOON
                      </span>
                    )}
                    {active && !item.soon && <ChevronRight className="w-3.5 h-3.5 ml-auto opacity-60" />}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-[var(--con-line)]">
        <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[var(--con-surface-2)] border border-[var(--con-line)]">
          <div className="console-avatar w-8 h-8 text-[11px]">
            {user?.email?.[0]?.toUpperCase() ?? "P"}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold truncate text-[var(--con-ink)]">{user?.email ?? "Professor"}</div>
            <div className="text-[10px] text-emerald-600 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              {primary ?? "teacher"} · ativo
            </div>
          </div>
          <button
            onClick={async () => {
              await supabase.auth.signOut();
              navigate({ to: "/auth" });
            }}
            className="console-icon-btn !w-8 !h-8"
            aria-label="Sair"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </>
  );

  return (
    <div className="console-shell min-h-screen antialiased flex">
      {/* Sidebar desktop */}
      <aside className="console-sidebar hidden md:flex w-64 shrink-0 flex-col sticky top-0 h-screen">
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
              className="md:hidden fixed inset-0 bg-black/40 z-40"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: "spring", stiffness: 300, damping: 32 }}
              className="console-sidebar md:hidden fixed left-0 top-0 bottom-0 w-72 z-50 flex flex-col"
            >
              <button
                onClick={() => setMobileOpen(false)}
                className="absolute top-3 right-3 console-icon-btn !w-8 !h-8 z-10"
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
        <header className="console-topbar h-16 sticky top-0 z-30 px-4 sm:px-6 flex items-center gap-3">
          <button
            onClick={() => setMobileOpen(true)}
            className="md:!hidden console-icon-btn"
            aria-label="Abrir menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="hidden sm:flex items-center gap-2 text-xs text-[var(--con-ink-3)] min-w-0">
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>Professor</span>
            <ChevronRight className="w-3 h-3" />
            <span className="text-[var(--con-ink)] font-semibold text-sm truncate">{activeItem?.label ?? "Painel"}</span>
          </div>

          <div className="flex-1" />

          <button
            onClick={() => setSearchOpen(true)}
            className="console-pill hidden md:flex"
            title="Busca global (cursos, aulas e alunos)"
            aria-label="Buscar cursos, aulas e alunos"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Buscar…</span>
            <span className="ml-3 inline-flex items-center px-1.5 py-0.5 rounded bg-[var(--con-surface-2)] border border-[var(--con-line)] text-[9px] font-bold uppercase tracking-wider">
              <Command className="w-2.5 h-2.5" />K
            </span>
          </button>

          <NotificationBell />

          <TeacherSearchPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
        </header>

        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
