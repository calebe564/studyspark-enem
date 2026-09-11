import { useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Home,
  BookOpen,
  FileText,
  PenLine,
  ListChecks,
  LineChart,
  Users,
  Radio,
  Menu,
  X,
  LogOut,
  Bell,
  Flame,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { useAuth } from "@/hooks/useAuth";
import { useStudyPlan } from "@/hooks/useStudyPlan";
import { useSubscription } from "@/hooks/useSubscription";
import { supabase } from "@/integrations/supabase/client";
import { toolCategories } from "@/lib/nav-tools";


/**
 * StudentLayout - shell com menu lateral para a área do aluno, no estilo
 * pedido pelo usuário (referência de dashboard com sidebar). Usado hoje
 * apenas em /dashboard; as demais páginas do aluno continuam com a Navbar
 * horizontal - nada foi removido, só a tela inicial ganhou esse formato.
 */

type NavItem = { to: string; label: string; icon: typeof Home; exact?: boolean };

const NAV: NavItem[] = [
  { to: "/dashboard", label: "Início", icon: Home, exact: true },
  { to: "/revisoes", label: "Trilhas de Estudo", icon: BookOpen },
  { to: "/simulados", label: "Simulados", icon: FileText },
  { to: "/redacao", label: "Redações", icon: PenLine },
  { to: "/missoes", label: "Missões", icon: ListChecks },
  { to: "/performance", label: "Desempenho", icon: LineChart },
  { to: "/comunidade", label: "Comunidade", icon: Users },
  { to: "/lives", label: "Aulas ao vivo", icon: Radio },
];

// Rotas já presentes no bloco principal acima - não repetimos nas seções.
const PRIMARY_ROUTES = new Set(NAV.map((i) => i.to));


export function StudentSidebarLayout({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { plan } = useStudyPlan();
  const { isPremium } = useSubscription();
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const displayName = (
    user?.user_metadata?.display_name ||
    user?.email?.split("@")[0] ||
    "Estudante"
  )
    .trim()
    .split(/\s+/)[0];

  const sidebarContent = (
    <>
      <div className="px-5 py-5 border-b border-[var(--con-line)] flex items-center justify-between gap-2.5">
        <Logo iconSize={34} />
        <button
          onClick={() => setSidebarOpen(false)}
          className="lg:!hidden console-icon-btn !w-8 !h-8"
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
              className="console-nav-item"
              data-active={active}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}

        {toolCategories.map((cat) => {
          const items = cat.items.filter((i) => !PRIMARY_ROUTES.has(i.to));
          if (items.length === 0) return null;
          return (
            <div key={cat.key} className="pt-4">
              <p className="px-3 pb-1.5 text-[10px] font-semibold tracking-[0.18em] text-[var(--con-text-dim,inherit)] opacity-60">
                {cat.label}
              </p>
              <div className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.to}
                      to={item.to as never}
                      onClick={() => setSidebarOpen(false)}
                      className="console-nav-item"
                      data-active={path.startsWith(item.to)}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                      {item.badge && (
                        <span
                          className={`ml-auto shrink-0 rounded-full bg-gradient-to-r ${item.badge.className} px-1.5 py-0.5 text-[9px] font-bold leading-none`}
                        >
                          {item.badge.text}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>


      {!isPremium && (
        <div className="mx-3 mb-3 rounded-xl bg-gradient-cta text-white p-4">
          <p className="font-semibold text-sm">Plano Premium</p>
          <p className="text-xs opacity-90 mt-1">Aproveite todos os recursos exclusivos.</p>
          <Link
            to="/pricing"
            className="mt-3 inline-flex items-center justify-center w-full rounded-lg bg-white/15 hover:bg-white/25 transition-colors text-sm font-medium py-2"
          >
            Ver planos
          </Link>
        </div>
      )}

      <div className="p-3 border-t border-[var(--con-line)]">
        <button
          onClick={async () => {
            await supabase.auth.signOut();
            navigate({ to: "/auth" });
          }}
          className="console-nav-item w-full"
        >
          <LogOut className="w-4 h-4" /> Sair
        </button>
      </div>
    </>
  );

  return (
    <div className="console-shell min-h-screen flex">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`console-sidebar w-72 max-w-[85vw] shrink-0 flex flex-col
          fixed inset-y-0 left-0 z-50 transition-transform duration-200 ease-out
          lg:static lg:z-auto lg:w-64 lg:translate-x-0
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        {sidebarContent}
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="console-topbar sticky top-0 z-30 h-16 px-3 sm:px-6 flex items-center justify-between gap-3">
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:!hidden console-icon-btn shrink-0"
            aria-label="Abrir menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div />
          <div className="flex items-center gap-3 sm:gap-5">
            {plan && (
              <div className="console-pill hidden sm:flex">
                <Flame className="w-4 h-4 text-orange-500" />
                {plan.streak} dia{plan.streak === 1 ? "" : "s"} de sequência
              </div>
            )}
            <button
              className="relative console-icon-btn"
              aria-label="Notificações"
            >
              <Bell className="w-5 h-5" />
            </button>
            <Link to="/perfil" className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-full bg-gradient-cta flex items-center justify-center text-white text-sm font-semibold shrink-0">
                {displayName[0]?.toUpperCase()}
              </div>
              <div className="hidden sm:block text-left leading-tight">
                <div className="text-sm font-semibold">{displayName}</div>
                <div className="text-xs text-[var(--con-ink-3)]">
                  {isPremium ? "Aluno Premium" : "Plano Free"}
                </div>
              </div>
            </Link>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
