import { createFileRoute, Outlet, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useRoles } from "@/hooks/useRoles";
import { supabase } from "@/integrations/supabase/client";
import {
  LayoutDashboard, Users, GraduationCap, BookOpen, PlayCircle,
  DollarSign, FileCheck, Settings, BarChart3, LogOut, Menu, X,
  Trash2, Search, Bell, Building2, ShieldCheck, ChevronDown,
} from "lucide-react";

export const Route = createFileRoute("/super-admin")({
  component: SuperAdminLayout,
  head: () => ({
    meta: [
      { title: "Console Admin · Norta" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

type NavItem = { to: string; label: string; icon: typeof LayoutDashboard; exact?: boolean; group: string };

const NAV: NavItem[] = [
  { to: "/super-admin", label: "Visão geral", icon: LayoutDashboard, exact: true, group: "Operação" },
  { to: "/super-admin/relatorios", label: "Relatórios", icon: BarChart3, group: "Operação" },
  { to: "/super-admin/financeiro", label: "Financeiro", icon: DollarSign, group: "Operação" },

  { to: "/super-admin/alunos", label: "Alunos", icon: Users, group: "Pessoas" },
  { to: "/super-admin/professores", label: "Professores", icon: GraduationCap, group: "Pessoas" },
  { to: "/super-admin/solicitacoes-professores", label: "Solicitações", icon: FileCheck, group: "Pessoas" },
  { to: "/super-admin/exclusoes-usuarios", label: "Exclusões", icon: Trash2, group: "Pessoas" },

  { to: "/super-admin/cursos", label: "Cursos", icon: BookOpen, group: "Catálogo" },
  { to: "/super-admin/aulas", label: "Aulas", icon: PlayCircle, group: "Catálogo" },

  { to: "/super-admin/configuracoes", label: "Configurações", icon: Settings, group: "Sistema" },
];

const GROUPS = ["Operação", "Pessoas", "Catálogo", "Sistema"] as const;

function SuperAdminLayout() {
  const { user, isSuperAdmin, loading } = useRoles();
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate({ to: "/auth" as never, search: { redirect: path } as never, replace: true });
      return;
    }
    if (!isSuperAdmin) {
      navigate({ to: "/unauthorized", replace: true });
    }
  }, [user, isSuperAdmin, loading, navigate, path]);

  useEffect(() => { setMobileOpen(false); }, [path]);

  if (loading || !user || !isSuperAdmin) {
    return (
      <div className="sa-root min-h-screen grid place-items-center">
        <div className="flex items-center gap-3 text-sm text-[var(--sa-text-soft)]">
          <div className="w-4 h-4 rounded-full border-2 border-[var(--sa-border-strong)] border-t-[var(--sa-primary)] animate-spin" />
          Autenticando sessão administrativa…
        </div>
      </div>
    );
  }

  const active = (item: NavItem) => (item.exact ? path === item.to : path.startsWith(item.to));
  const current = NAV.find(active);

  const onLogout = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/auth" });
  };

  return (
    <div className="sa-root min-h-screen flex">
      {/* Sidebar — desktop */}
      <aside className="hidden lg:flex w-[248px] shrink-0 flex-col" style={{ background: "var(--sa-sidebar-bg)" }}>
        <SidebarBrand />
        <SidebarNav active={active} />
        <SidebarFooter email={user.email ?? ""} onLogout={onLogout} />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-slate-900/60" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] flex flex-col" style={{ background: "var(--sa-sidebar-bg)" }}>
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
              <Brand />
              <button
                onClick={() => setMobileOpen(false)}
                aria-label="Fechar menu"
                className="p-1.5 rounded text-slate-300 hover:bg-white/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <SidebarNav active={active} />
            <SidebarFooter email={user.email ?? ""} onLogout={onLogout} />
          </aside>
        </div>
      )}

      {/* Main */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 border-b border-[var(--sa-border)] bg-[var(--sa-surface)] px-4 sm:px-6 flex items-center gap-3">
          <button
            onClick={() => setMobileOpen(true)}
            className="lg:hidden p-1.5 rounded text-[var(--sa-text-muted)] hover:bg-[var(--sa-surface-2)]"
            aria-label="Abrir menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Breadcrumb */}
          <nav className="flex items-center gap-2 text-[12px] min-w-0">
            <span className="text-[var(--sa-text-soft)]">Console</span>
            <span className="text-[var(--sa-text-soft)]">/</span>
            <span className="font-semibold text-[var(--sa-text)] truncate">
              {current?.group ?? "Operação"}
            </span>
            <span className="text-[var(--sa-text-soft)]">/</span>
            <span className="font-semibold text-[var(--sa-text)] truncate">
              {current?.label ?? "Visão geral"}
            </span>
          </nav>

          {/* Search (decorativo) */}
          <div className="hidden md:flex items-center gap-2 ml-6 px-3 h-9 rounded-md border border-[var(--sa-border)] bg-[var(--sa-surface-2)] text-[12px] text-[var(--sa-text-soft)] w-72">
            <Search className="w-3.5 h-3.5" />
            <span>Buscar em todos os módulos…</span>
            <kbd className="ml-auto text-[10px] font-mono text-[var(--sa-text-soft)] bg-white border border-[var(--sa-border)] rounded px-1.5 py-0.5">
              ⌘K
            </kbd>
          </div>

          <div className="ml-auto flex items-center gap-1">
            <button className="sa-btn sa-btn-ghost" aria-label="Notificações">
              <Bell className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 ml-1 pl-3 border-l border-[var(--sa-border)]">
              <div className="text-right hidden sm:block">
                <div className="text-[11px] font-semibold text-[var(--sa-text)] leading-tight">Operador</div>
                <div className="text-[10px] text-[var(--sa-text-soft)] truncate max-w-[160px]">{user.email}</div>
              </div>
              <div className="w-8 h-8 rounded-full bg-[var(--sa-primary)] text-white grid place-items-center text-[11px] font-bold">
                {user.email?.[0]?.toUpperCase() ?? "A"}
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="w-9 h-9 rounded-md bg-white/10 border border-white/10 grid place-items-center">
        <Building2 className="w-4.5 h-4.5 text-sky-300" />
      </div>
      <div className="leading-tight">
        <div className="text-[9.5px] tracking-[0.22em] text-sky-300/80 font-bold">NORTA · ENTERPRISE</div>
        <div className="font-semibold text-[13.5px] text-white">Console Admin</div>
      </div>
    </div>
  );
}

function SidebarBrand() {
  return (
    <div className="px-4 py-4 border-b border-white/5">
      <Brand />
    </div>
  );
}

function SidebarNav({ active }: { active: (i: NavItem) => boolean }) {
  return (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
      {GROUPS.map((group) => (
        <div key={group}>
          <div className="px-2 mb-1.5 text-[10px] uppercase tracking-[0.16em] font-bold text-slate-500">
            {group}
          </div>
          <ul className="space-y-0.5">
            {NAV.filter((n) => n.group === group).map((item) => {
              const isActive = active(item);
              const Icon = item.icon;
              return (
                <li key={item.to}>
                  <Link
                    to={item.to as never}
                    className={`relative flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[12.5px] transition ${
                      isActive
                        ? "bg-[var(--sa-sidebar-active-bg)] text-white font-semibold"
                        : "text-slate-300 hover:text-white hover:bg-white/[0.04]"
                    }`}
                  >
                    {isActive && (
                      <span
                        className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-r"
                        style={{ background: "var(--sa-sidebar-active-bar)" }}
                      />
                    )}
                    <Icon className={`w-4 h-4 ${isActive ? "text-sky-300" : "text-slate-400"}`} />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function SidebarFooter({ email, onLogout }: { email: string; onLogout: () => void }) {
  return (
    <div className="p-3 border-t border-white/5 space-y-2">
      <div className="flex items-center gap-2 px-2 py-1.5 rounded-md text-[10.5px] text-sky-300 font-semibold">
        <ShieldCheck className="w-3.5 h-3.5" /> Sessão privilegiada
      </div>
      <button
        onClick={onLogout}
        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-[12px] text-slate-300 hover:text-white hover:bg-white/[0.04] transition"
      >
        <span className="flex items-center gap-2 min-w-0">
          <LogOut className="w-3.5 h-3.5" />
          <span className="truncate">{email}</span>
        </span>
        <ChevronDown className="w-3 h-3 opacity-60" />
      </button>
    </div>
  );
}
