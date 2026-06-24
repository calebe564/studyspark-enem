import { createFileRoute, Outlet, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAdmin, logAdminAccess } from "@/hooks/useAdmin";
import { supabase } from "@/integrations/supabase/client";
import {
  LayoutDashboard, Users, BookOpen, FileText, PenLine, DollarSign,
  BarChart3, MessageCircle, Sparkles, Settings, ShieldCheck, LogOut, Search, Bell, ChevronRight, AlertTriangle, GraduationCap
} from "lucide-react";

export const Route = createFileRoute("/admin")({
  component: AdminLayout,
  head: () => ({
    meta: [
      { title: "Admin · Norta Academy" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

type NavItem = { to: string; label: string; icon: typeof LayoutDashboard; exact?: boolean };
const NAV: NavItem[] = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/admin/usuarios", label: "Usuários", icon: Users },
  { to: "/admin/cargos", label: "Cargos", icon: ShieldCheck },
  { to: "/admin/professores", label: "Professores", icon: GraduationCap },
  { to: "/admin/conteudo", label: "Conteúdo", icon: BookOpen },
  { to: "/admin/simulados", label: "Simulados", icon: FileText },
  { to: "/admin/redacoes", label: "Redações", icon: PenLine },
  { to: "/admin/financeiro", label: "Financeiro", icon: DollarSign },
  { to: "/admin/planos", label: "Planos", icon: Sparkles },
  { to: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/admin/comunidade", label: "Comunidade", icon: MessageCircle },
  { to: "/admin/ia", label: "IA", icon: Sparkles },
  { to: "/admin/seguranca", label: "Segurança", icon: ShieldCheck },
  { to: "/admin/premium-logs", label: "Logs Premium", icon: ShieldCheck },
  { to: "/admin/alertas", label: "Alertas", icon: AlertTriangle },
  { to: "/admin/configuracoes", label: "Configurações", icon: Settings },
];

function AdminLayout() {
  const { user, isAdmin, loading } = useAdmin();
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    if (loading) return;
    if (!user || !isAdmin) {
      navigate({ to: "/admin/login", search: { redirect: path } as never, replace: true });
    }
  }, [user, isAdmin, loading, navigate, path]);

  if (loading || !user || !isAdmin) {
    return (
      <div className="min-h-screen bg-[#070A14] text-white grid place-items-center">
        <div className="flex items-center gap-3 text-sm text-white/60">
          <div className="w-4 h-4 rounded-full border-2 border-white/20 border-t-white animate-spin" />
          Verificando credenciais administrativas…
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#070A14] text-white antialiased flex">
      {/* Sidebar */}
      <aside className="w-64 shrink-0 border-r border-white/5 bg-gradient-to-b from-[#0B0F1E] to-[#070A14] flex flex-col">
        <div className="px-5 py-5 border-b border-white/5 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-fuchsia-500 via-violet-500 to-cyan-400 grid place-items-center shadow-[0_0_24px_rgba(168,85,247,0.4)]">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="text-[10px] tracking-[0.25em] text-white/40 font-bold">NORTA</div>
            <div className="font-display font-bold text-sm">Admin Console</div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
          {NAV.map((item) => {
            const active = item.exact ? path === item.to : path.startsWith(item.to);
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to as never}
                className={`group flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all ${
                  active
                    ? "bg-white/[0.06] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] border border-white/10"
                    : "text-white/55 hover:text-white hover:bg-white/[0.03]"
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? "text-fuchsia-400" : ""}`} />
                <span className="font-medium">{item.label}</span>
                {active && <ChevronRight className="w-3.5 h-3.5 ml-auto text-white/40" />}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/5">
          <div className="flex items-center gap-3 p-2.5 rounded-lg bg-white/[0.03] border border-white/5">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-400 to-cyan-500 grid place-items-center text-[11px] font-bold">
              {user.email?.[0]?.toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium truncate">{user.email}</div>
              <div className="text-[10px] text-emerald-400 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Admin · ativo
              </div>
            </div>
            <button
              onClick={async () => {
                await logAdminAccess("logout");
                await supabase.auth.signOut();
                navigate({ to: "/admin/login" });
              }}
              className="text-white/50 hover:text-white p-1.5 rounded-md hover:bg-white/5"
              aria-label="Sair"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 border-b border-white/5 bg-[#0B0F1E]/80 backdrop-blur px-6 flex items-center gap-4">
          <div className="flex items-center gap-2 text-xs text-white/40">
            <span>Admin</span>
            <ChevronRight className="w-3 h-3" />
            <span className="text-white/80 font-medium">
              {NAV.find((n) => (n.exact ? path === n.to : path.startsWith(n.to)))?.label ?? "Console"}
            </span>
          </div>
          <div className="flex-1 max-w-md ml-auto">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/30" />
              <input
                placeholder="Buscar usuários, conteúdo, transações…"
                className="w-full bg-white/[0.04] border border-white/5 rounded-lg pl-9 pr-3 py-1.5 text-xs placeholder:text-white/30 focus:outline-none focus:border-fuchsia-500/40 focus:bg-white/[0.06]"
              />
            </div>
          </div>
          <button className="relative p-1.5 rounded-md hover:bg-white/5 text-white/60 hover:text-white">
            <Bell className="w-4 h-4" />
            <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-fuchsia-500" />
          </button>
        </header>
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
