import { createFileRoute, Outlet, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useRoles } from "@/hooks/useRoles";
import { supabase } from "@/integrations/supabase/client";
import {
  Crown, LayoutDashboard, Users, GraduationCap, BookOpen, PlayCircle,
  DollarSign, FileCheck, Settings, BarChart3, LogOut, Menu, X, ChevronRight, ShieldCheck, Trash2,
} from "lucide-react";

export const Route = createFileRoute("/super-admin")({
  component: SuperAdminLayout,
  head: () => ({
    meta: [
      { title: "Super Admin · Norta Academy" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

type NavItem = { to: string; label: string; icon: typeof LayoutDashboard; exact?: boolean };

const NAV: NavItem[] = [
  { to: "/super-admin", label: "Visão geral", icon: LayoutDashboard, exact: true },
  { to: "/super-admin/alunos", label: "Alunos", icon: Users },
  { to: "/super-admin/professores", label: "Professores", icon: GraduationCap },
  { to: "/super-admin/cursos", label: "Cursos", icon: BookOpen },
  { to: "/super-admin/aulas", label: "Aulas", icon: PlayCircle },
  { to: "/super-admin/financeiro", label: "Financeiro", icon: DollarSign },
  { to: "/super-admin/solicitacoes-professores", label: "Solicitações de Professores", icon: FileCheck },
  { to: "/super-admin/exclusoes-usuarios", label: "Exclusões de Usuários", icon: Trash2 },
  { to: "/super-admin/relatorios", label: "Relatórios", icon: BarChart3 },
  { to: "/super-admin/configuracoes", label: "Configurações", icon: Settings },
];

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

  // Close drawer on navigation
  useEffect(() => { setMobileOpen(false); }, [path]);

  if (loading || !user || !isSuperAdmin) {
    return (
      <div className="min-h-screen bg-[#070A14] text-white grid place-items-center">
        <div className="flex items-center gap-3 text-sm text-white/60">
          <div className="w-4 h-4 rounded-full border-2 border-white/20 border-t-white animate-spin" />
          Verificando credenciais de Super Admin…
        </div>
      </div>
    );
  }

  const active = (item: NavItem) => (item.exact ? path === item.to : path.startsWith(item.to));
  const currentLabel = NAV.find(active)?.label ?? "Console";

  return (
    <div className="min-h-screen bg-[#070A14] text-white antialiased flex">
      {/* Sidebar — desktop */}
      <aside className="hidden lg:flex w-64 shrink-0 border-r border-white/5 bg-gradient-to-b from-[#0D0A06] via-[#0B0F1E] to-[#070A14] flex-col">
        <SidebarBrand />
        <SidebarNav active={active} />
        <SidebarFooter email={user.email ?? ""} onLogout={async () => {
          await supabase.auth.signOut();
          navigate({ to: "/auth" });
        }} />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] bg-gradient-to-b from-[#0D0A06] to-[#070A14] border-r border-white/10 flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
              <Brand />
              <button onClick={() => setMobileOpen(false)} aria-label="Fechar menu" className="p-1.5 rounded hover:bg-white/5">
                <X className="w-4 h-4" />
              </button>
            </div>
            <SidebarNav active={active} />
            <SidebarFooter email={user.email ?? ""} onLogout={async () => {
              await supabase.auth.signOut();
              navigate({ to: "/auth" });
            }} />
          </aside>
        </div>
      )}

      {/* Main */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 border-b border-white/5 bg-[#0B0F1E]/80 backdrop-blur px-4 sm:px-6 flex items-center gap-3">
          <button
            onClick={() => setMobileOpen(true)}
            className="lg:hidden p-1.5 rounded hover:bg-white/5 text-white/70"
            aria-label="Abrir menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 text-xs text-white/40 min-w-0">
            <Crown className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">Super Admin</span>
            <ChevronRight className="w-3 h-3" />
            <span className="text-white/80 font-medium truncate">{currentLabel}</span>
          </div>
          <div className="ml-auto flex items-center gap-2 text-[10px] text-amber-300 font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">ACESSO TOTAL</span>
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
    <div className="flex items-center gap-3">
      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 grid place-items-center shadow-[0_0_24px_rgba(251,191,36,0.4)]">
        <Crown className="w-5 h-5 text-black" />
      </div>
      <div>
        <div className="text-[10px] tracking-[0.25em] text-amber-300/80 font-bold">NORTA · NA</div>
        <div className="font-display font-bold text-sm">Super Admin</div>
      </div>
    </div>
  );
}

function SidebarBrand() {
  return (
    <div className="px-5 py-5 border-b border-white/5">
      <Brand />
    </div>
  );
}

function SidebarNav({ active }: { active: (i: NavItem) => boolean }) {
  return (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
      {NAV.map((item) => {
        const isActive = active(item);
        const Icon = item.icon;
        return (
          <Link
            key={item.to}
            to={item.to as never}
            className={`group flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all ${
              isActive
                ? "bg-amber-400/10 text-white border border-amber-400/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
                : "text-white/55 hover:text-white hover:bg-white/[0.03] border border-transparent"
            }`}
          >
            <Icon className={`w-4 h-4 ${isActive ? "text-amber-300" : ""}`} />
            <span className="font-medium">{item.label}</span>
            {isActive && <ChevronRight className="w-3.5 h-3.5 ml-auto text-amber-300/70" />}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarFooter({ email, onLogout }: { email: string; onLogout: () => void }) {
  return (
    <div className="p-3 border-t border-white/5">
      <div className="flex items-center gap-3 p-2.5 rounded-lg bg-white/[0.03] border border-white/5">
        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 grid place-items-center text-[11px] font-bold text-black">
          {email[0]?.toUpperCase() ?? "S"}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-xs font-medium truncate">{email}</div>
          <div className="text-[10px] text-amber-300 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-pulse" /> Super Admin
          </div>
        </div>
        <button
          onClick={onLogout}
          className="text-white/50 hover:text-white p-1.5 rounded-md hover:bg-white/5"
          aria-label="Sair"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
