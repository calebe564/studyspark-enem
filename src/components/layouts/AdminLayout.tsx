import { useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Users,
  BookOpen,
  FileText,
  PenLine,
  DollarSign,
  BarChart3,
  MessageCircle,
  Sparkles,
  Settings,
  ShieldCheck,
  LogOut,
  Search,
  Bell,
  ChevronRight,
  AlertTriangle,
  GraduationCap,
  Workflow,
  Megaphone,
  Menu,
  X,
  Bug,
  Building2,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { useAdmin, logAdminAccess } from "@/hooks/useAdmin";
import { supabase } from "@/integrations/supabase/client";

/**
 * AdminLayout - shell EXCLUSIVO da área administrativa.
 *
 * Regra de separação:
 * - Não importa Navbar/Footer do aluno.
 * - Não importa TeacherLayout.
 * - Não compartilha sidebar/topbar com nenhum outro papel.
 * Qualquer mudança visual aqui afeta SOMENTE admins.
 *
 * Responsivo: em telas < lg, o menu lateral vira um drawer que abre
 * por um botão de menu no header, em vez de ficar sempre fixo na tela.
 */

type NavItem = { to: string; label: string; icon: typeof LayoutDashboard; exact?: boolean };

const ADMIN_NAV: NavItem[] = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/admin/usuarios", label: "Usuários", icon: Users },
  { to: "/admin/cargos", label: "Cargos", icon: ShieldCheck },
  { to: "/admin/professores", label: "Professores", icon: GraduationCap },
  { to: "/admin/escolas", label: "Escolas", icon: Building2 },
  { to: "/admin/escolas-financeiro", label: "Financeiro Escolar", icon: DollarSign },
  { to: "/admin/conteudo", label: "Conteúdo", icon: BookOpen },
  { to: "/admin/simulados", label: "Simulados", icon: FileText },
  { to: "/admin/redacoes", label: "Redações", icon: PenLine },
  { to: "/admin/financeiro", label: "Financeiro", icon: DollarSign },
  { to: "/admin/planos", label: "Planos", icon: Sparkles },
  { to: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/admin/marketing", label: "Marketing", icon: Megaphone },
  { to: "/admin/comunidade", label: "Comunidade", icon: MessageCircle },
  { to: "/admin/automacoes", label: "Automações", icon: Workflow },
  { to: "/admin/ia", label: "IA", icon: Sparkles },
  { to: "/admin/seguranca", label: "Segurança", icon: ShieldCheck },
  { to: "/admin/premium-logs", label: "Logs Premium", icon: ShieldCheck },
  { to: "/admin/alertas", label: "Alertas", icon: AlertTriangle },
  { to: "/admin/erros", label: "Erros", icon: Bug },
  { to: "/admin/configuracoes", label: "Configurações", icon: Settings },
];

export function AdminLayout({ children }: { children: ReactNode }) {
  const { user, isAdmin, loading } = useAdmin();
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (loading || !user || !isAdmin) {
    return (
      <div className="console-shell min-h-screen grid place-items-center">
        <div className="flex items-center gap-3 text-sm text-[var(--con-ink-2)]">
          <div className="w-4 h-4 rounded-full border-2 border-[var(--con-line-strong)] border-t-[var(--con-accent)] animate-spin" />
          Verificando credenciais administrativas…
        </div>
      </div>
    );
  }

  const currentLabel =
    ADMIN_NAV.find((n) => (n.exact ? path === n.to : path.startsWith(n.to)))?.label ?? "Console";

  const sidebarContent = (
    <>
      <div className="px-5 py-5 border-b border-[var(--con-line)] flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <Logo iconSize={44} />
          <div className="leading-tight">
            <div className="console-brand font-display text-sm">Console Executivo</div>
          </div>
        </div>
        <button
          onClick={() => setSidebarOpen(false)}
          className="lg:!hidden console-icon-btn !w-8 !h-8"
          aria-label="Fechar menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
        {ADMIN_NAV.map((item) => {
          const active = item.exact ? path === item.to : path.startsWith(item.to);
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to as never}
              onClick={() => setSidebarOpen(false)}
              className="console-nav-item"
              data-active={active}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
              {active && <ChevronRight className="w-3.5 h-3.5 ml-auto shrink-0 opacity-60" />}
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-[var(--con-line)]">
        <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[var(--con-surface-2)] border border-[var(--con-line)]">
          <div className="console-avatar w-8 h-8 text-[11px] shrink-0">
            {user.email?.[0]?.toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold truncate text-[var(--con-ink)]">{user.email}</div>
            <div className="text-[10px] text-emerald-600 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> CMO · ativo
            </div>
          </div>
          <button
            onClick={async () => {
              await logAdminAccess("logout");
              await supabase.auth.signOut();
              navigate({ to: "/admin/login" });
            }}
            className="console-icon-btn !w-8 !h-8 shrink-0"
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
      {/* Overlay mobile - fecha o drawer ao clicar fora */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar: fixa em telas grandes, drawer deslizante em telas pequenas */}
      <aside
        className={`console-sidebar w-72 max-w-[85vw] shrink-0 flex flex-col
          fixed inset-y-0 left-0 z-50 transition-transform duration-200 ease-out
          lg:static lg:z-auto lg:w-64 lg:translate-x-0
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        {sidebarContent}
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="console-topbar sticky top-0 z-30 h-16 px-3 sm:px-6 flex items-center gap-2 sm:gap-4">
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:!hidden console-icon-btn shrink-0"
            aria-label="Abrir menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="hidden sm:flex items-center gap-2 text-xs text-[var(--con-ink-3)] shrink-0">
            <span>Admin</span>
            <ChevronRight className="w-3 h-3" />
            <span className="text-[var(--con-ink)] font-semibold text-sm">{currentLabel}</span>
          </div>
          <div className="sm:hidden text-sm text-[var(--con-ink)] font-semibold truncate">
            {currentLabel}
          </div>

          <div className="hidden md:flex flex-1 max-w-md ml-auto">
            <div className="relative w-full">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--con-ink-3)]" />
              <input
                placeholder="Buscar usuários, conteúdo, transações…"
                className="w-full bg-[var(--con-surface-2)] border border-[var(--con-line)] rounded-full pl-9 pr-3 h-9 text-xs focus:outline-none focus:border-[var(--con-accent)] focus:bg-[var(--con-surface)]"
              />
            </div>
          </div>
          <button className="relative console-icon-btn ml-auto md:ml-0 shrink-0">
            <Bell className="w-4 h-4" />
            <span className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-[var(--con-accent)]" />
          </button>
        </header>
        <main className="flex-1 overflow-y-auto overflow-x-hidden">{children}</main>
      </div>
    </div>
  );
}
