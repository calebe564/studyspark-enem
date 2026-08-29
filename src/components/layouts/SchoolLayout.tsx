import { useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Users,
  BookOpen,
  FileText,
  CreditCard,
  LogOut,
  Menu,
  X,
  ChevronRight,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { useRoles } from "@/hooks/useRoles";
import { supabase } from "@/integrations/supabase/client";

/**
 * SchoolLayout - shell EXCLUSIVO do Painel Escolar (diretor/gestor de
 * escola parceira). Não compartilha sidebar/topbar com Admin, Professor
 * ou Aluno - mudanças aqui afetam SOMENTE diretores escolares.
 *
 * Responsivo: menu vira drawer em telas pequenas, mesmo padrão do AdminLayout.
 */

type NavItem = { to: string; label: string; icon: typeof LayoutDashboard; exact?: boolean };

const NAV: NavItem[] = [
  { to: "/escola", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/escola/alunos", label: "Alunos", icon: Users },
  { to: "/escola/turmas", label: "Turmas", icon: BookOpen },
  { to: "/escola/financeiro", label: "Plano e financeiro", icon: CreditCard },
  { to: "/escola/relatorios", label: "Relatórios", icon: FileText },
];

export function SchoolLayout({ children }: { children: ReactNode }) {
  const { user, loading } = useRoles();
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-background grid place-items-center">
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <div className="w-4 h-4 rounded-full border-2 border-muted-foreground/30 border-t-primary animate-spin" />
          Carregando painel escolar…
        </div>
      </div>
    );
  }

  const currentLabel =
    NAV.find((n) => (n.exact ? path === n.to : path.startsWith(n.to)))?.label ?? "Painel Escolar";

  const sidebarContent = (
    <>
      <div className="px-5 py-5 border-b flex items-center justify-between gap-2.5">
        <Logo iconSize={36} />
        <button
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden text-muted-foreground hover:text-foreground p-1.5 rounded-md hover:bg-muted"
          aria-label="Fechar menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
        {NAV.map((item) => {
          const active = item.exact ? path === item.to : path.startsWith(item.to);
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to as never}
              onClick={() => setSidebarOpen(false)}
              className={`group flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all ${
                active
                  ? "bg-primary/10 text-primary font-medium"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
              {active && <ChevronRight className="w-3.5 h-3.5 ml-auto shrink-0" />}
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t">
        <button
          onClick={async () => {
            await supabase.auth.signOut();
            navigate({ to: "/auth" });
          }}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-muted"
        >
          <LogOut className="w-4 h-4" /> Sair
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-background flex">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`w-72 max-w-[85vw] shrink-0 border-r bg-card flex flex-col
          fixed inset-y-0 left-0 z-50 transition-transform duration-200 ease-out
          lg:static lg:z-auto lg:w-64 lg:translate-x-0
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        {sidebarContent}
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 border-b bg-card/80 backdrop-blur px-3 sm:px-6 flex items-center gap-3">
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden text-muted-foreground hover:text-foreground p-1.5 rounded-md hover:bg-muted shrink-0"
            aria-label="Abrir menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="text-sm font-medium">{currentLabel}</span>
        </header>
        <main className="flex-1 overflow-y-auto overflow-x-hidden">{children}</main>
      </div>
    </div>
  );
}
