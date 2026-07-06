import { createFileRoute, Outlet, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useRoles } from "@/hooks/useRoles";
import { supabase } from "@/integrations/supabase/client";
import {
  LayoutDashboard, Users, GraduationCap, BookOpen, PlayCircle,
  DollarSign, FileCheck, Settings, BarChart3, LogOut, Menu, X,
  Trash2, Search, Bell, Sparkles, ShieldCheck, ChevronDown,
  Plus, HelpCircle, Megaphone, LifeBuoy, Shield, KeyRound,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { SaCommandPalette } from "@/components/super-admin/SaCommandPalette";

export const Route = createFileRoute("/super-admin")({
  component: SuperAdminLayout,
  head: () => ({
    meta: [
      { title: "Console Admin · Norta" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

type NavItem = { to: string; label: string; icon: typeof LayoutDashboard; exact?: boolean; group: string; badge?: string };

const NAV: NavItem[] = [
  { to: "/super-admin",                             label: "Visão geral",       icon: LayoutDashboard, exact: true, group: "Operação" },
  { to: "/super-admin/dashboard-executivo",         label: "Dashboard Executivo", icon: BarChart3,                  group: "Operação", badge: "Live" },
  { to: "/super-admin/relatorios",                  label: "Relatórios",        icon: BarChart3,                    group: "Operação" },
  { to: "/super-admin/financeiro",                  label: "Financeiro",        icon: DollarSign,                   group: "Operação" },
  { to: "/super-admin/marketing",                   label: "Marketing",         icon: Megaphone,                    group: "Operação", badge: "Novo" },
  { to: "/super-admin/suporte",                     label: "Suporte",           icon: LifeBuoy,                     group: "Operação", badge: "Novo" },

  { to: "/super-admin/alunos",                      label: "Alunos",        icon: Users,                        group: "Pessoas" },
  { to: "/super-admin/professores",                 label: "Professores",   icon: GraduationCap,                group: "Pessoas" },
  { to: "/super-admin/solicitacoes-professores",    label: "Solicitações",  icon: FileCheck,                    group: "Pessoas" },
  { to: "/super-admin/exclusoes-usuarios",          label: "Exclusões",     icon: Trash2,                       group: "Pessoas" },

  { to: "/super-admin/cursos",                      label: "Cursos",        icon: BookOpen,                     group: "Catálogo" },
  { to: "/super-admin/aulas",                       label: "Aulas",         icon: PlayCircle,                   group: "Catálogo" },

  { to: "/super-admin/cargos",                      label: "Cargos",        icon: KeyRound,                     group: "Sistema", badge: "Novo" },
  { to: "/super-admin/seguranca",                   label: "Segurança",     icon: Shield,                       group: "Sistema", badge: "Novo" },
  { to: "/super-admin/configuracoes",               label: "Configurações", icon: Settings,                     group: "Sistema" },
];

const GROUPS = ["Operação", "Pessoas", "Catálogo", "Sistema"] as const;

function SuperAdminLayout() {
  const { user, isSuperAdmin, loading } = useRoles();
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  // Auth gate
  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate({ to: "/auth" as never, search: { redirect: path } as never, replace: true });
      return;
    }
    if (!isSuperAdmin) navigate({ to: "/unauthorized", replace: true });
  }, [user, isSuperAdmin, loading, navigate, path]);

  useEffect(() => { setMobileOpen(false); }, [path]);

  // ⌘K / Ctrl+K toggles command palette
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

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
    <div className="sa-root min-h-screen">
      {/* === Fixed Sidebar (desktop) === */}
      <aside
        className="hidden lg:flex fixed inset-y-0 left-0 w-[260px] z-30 flex-col"
        style={{ background: "var(--sa-sidebar-bg)", borderRight: "1px solid var(--sa-border)" }}
      >
        <SidebarBrand />
        <SidebarNav active={active} />
        <SidebarFooter email={user.email ?? ""} onLogout={onLogout} />
      </aside>

      {/* === Mobile drawer === */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] flex flex-col" style={{ background: "var(--sa-sidebar-bg)" }}>
            <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--sa-border)]">
              <Brand />
              <button
                onClick={() => setMobileOpen(false)}
                aria-label="Fechar menu"
                className="p-1.5 rounded text-[var(--sa-text-muted)] hover:bg-white/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <SidebarNav active={active} />
            <SidebarFooter email={user.email ?? ""} onLogout={onLogout} />
          </aside>
        </div>
      )}

      {/* === Main column (offset by sidebar) === */}
      <div className="lg:ml-[260px] min-h-screen flex flex-col">
        {/* Topbar */}
        <header
          className="sticky top-0 z-20 h-16 px-4 sm:px-6 flex items-center gap-3 border-b border-[var(--sa-border)]"
          style={{
            backdropFilter: "blur(14px)",
            background: "color-mix(in oklab, var(--sa-bg) 70%, transparent)",
          }}
        >
          <button
            onClick={() => setMobileOpen(true)}
            className="lg:hidden sa-btn sa-btn-ghost px-2"
            aria-label="Abrir menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Breadcrumb */}
          <nav className="flex items-center gap-2 text-[12.5px] min-w-0">
            <span className="text-[var(--sa-text-soft)]">Console</span>
            <span className="text-[var(--sa-text-faint)]">/</span>
            <span className="text-[var(--sa-text-muted)] hidden sm:inline">{current?.group ?? "Operação"}</span>
            <span className="text-[var(--sa-text-faint)] hidden sm:inline">/</span>
            <span className="font-semibold text-[var(--sa-text)] truncate">
              {current?.label ?? "Visão geral"}
            </span>
          </nav>

          {/* Global search trigger */}
          <button
            onClick={() => setPaletteOpen(true)}
            className="sa-search hidden md:flex ml-6 max-w-[420px]"
          >
            <Search className="w-3.5 h-3.5" />
            <span className="flex-1 text-left">Buscar módulos, pessoas, ações…</span>
            <span className="sa-kbd">⌘K</span>
          </button>

          <div className="ml-auto flex items-center gap-1.5">
            <button className="sa-btn sa-btn-secondary hidden sm:inline-flex">
              <Plus className="w-3.5 h-3.5" /> Novo
            </button>
            <button className="sa-btn sa-btn-ghost px-2" aria-label="Ajuda">
              <HelpCircle className="w-4 h-4" />
            </button>
            <button className="sa-btn sa-btn-ghost px-2 relative" aria-label="Notificações">
              <Bell className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-rose-400 sa-pulse-dot" />
            </button>
            <div className="flex items-center gap-2.5 ml-2 pl-3 border-l border-[var(--sa-border)]">
              <div className="text-right hidden sm:block leading-tight">
                <div className="text-[11.5px] font-semibold text-[var(--sa-text)]">Operador</div>
                <div className="text-[10px] text-[var(--sa-text-soft)] truncate max-w-[180px]">{user.email}</div>
              </div>
              <div
                className="w-9 h-9 rounded-full grid place-items-center text-white text-[12px] font-bold ring-2 ring-[var(--sa-border-glow)]"
                style={{ background: "var(--sa-gradient)" }}
              >
                {user.email?.[0]?.toUpperCase() ?? "A"}
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1">
          <motion.div
            key={path}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>

      <SaCommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <div
        className="w-9 h-9 rounded-xl grid place-items-center text-white relative overflow-hidden"
        style={{ background: "var(--sa-gradient)" }}
      >
        <Sparkles className="w-4.5 h-4.5 relative z-10" />
        <span className="absolute inset-0 sa-shimmer" />
      </div>
      <div className="leading-tight">
        <div className="text-[9.5px] tracking-[0.22em] font-bold text-[var(--sa-primary-hover)]">NORTA · ENTERPRISE</div>
        <div className="font-semibold text-[14px] text-[var(--sa-text)]">Console Admin</div>
      </div>
    </div>
  );
}

function SidebarBrand() {
  return (
    <div className="px-4 py-4 border-b border-[var(--sa-border)]">
      <Brand />
    </div>
  );
}

function SidebarNav({ active }: { active: (i: NavItem) => boolean }) {
  return (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
      {GROUPS.map((group) => (
        <div key={group}>
          <div className="px-2 mb-1.5 text-[9.5px] uppercase tracking-[0.2em] font-bold text-[var(--sa-text-faint)]">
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
                    className={`relative flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[12.5px] transition ${
                      isActive
                        ? "text-white font-semibold"
                        : "text-[var(--sa-sidebar-text)] hover:text-white hover:bg-white/[0.03]"
                    }`}
                    style={isActive ? { background: "var(--sa-sidebar-active-bg)" } : undefined}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="sa-sidebar-active"
                        className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r"
                        style={{ background: "var(--sa-gradient)" }}
                        transition={{ type: "spring", bounce: 0.2, duration: 0.5 }}
                      />
                    )}
                    <Icon className={`w-4 h-4 ${isActive ? "text-[var(--sa-primary-hover)]" : "text-[var(--sa-text-soft)]"}`} />
                    <span className="flex-1">{item.label}</span>
                    {item.badge && (
                      <span className="text-[9px] uppercase tracking-wider font-bold px-1.5 py-0.5 rounded bg-emerald-400/10 text-emerald-300 border border-emerald-400/30">
                        {item.badge}
                      </span>
                    )}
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
    <div className="p-3 border-t border-[var(--sa-border)] space-y-2">
      <div className="rounded-lg p-3 border border-[var(--sa-border)] bg-gradient-to-br from-[var(--sa-primary-soft)] to-transparent">
        <div className="flex items-center gap-2 text-[10.5px] font-semibold text-[var(--sa-primary-hover)] mb-1">
          <ShieldCheck className="w-3.5 h-3.5" /> Sessão privilegiada
        </div>
        <div className="text-[10.5px] text-[var(--sa-text-soft)] leading-snug">
          Todas as ações são auditadas em tempo real.
        </div>
      </div>
      <button
        onClick={onLogout}
        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-[12px] text-[var(--sa-sidebar-text)] hover:text-white hover:bg-white/[0.04] transition"
      >
        <span className="flex items-center gap-2 min-w-0">
          <div
            className="w-6 h-6 rounded-full grid place-items-center text-white text-[10px] font-bold"
            style={{ background: "var(--sa-gradient)" }}
          >
            {email[0]?.toUpperCase() ?? "A"}
          </div>
          <span className="truncate">{email}</span>
        </span>
        <LogOut className="w-3.5 h-3.5 opacity-60" />
      </button>
      <button onClick={onLogout} className="sr-only">Sair</button>
      <div className="flex items-center justify-between px-1 text-[10px] text-[var(--sa-text-faint)]">
        <span>v1.4.2 · Enterprise</span>
        <ChevronDown className="w-3 h-3" />
      </div>
    </div>
  );
}
