import { Link, useLocation } from "@tanstack/react-router";
import { ChevronRight, Home } from "lucide-react";

// Mapa de rotas das "Ferramentas" agrupadas — espelha o menu do Navbar.
// Mantido aqui de forma independente para evitar acoplamento circular.
const TOOLS_GROUP_LABEL = "Ferramentas";
const TOOL_ROUTES: Record<string, string> = {
  "/performance": "Performance",
  "/foco": "Foco",
  "/sprint-enem": "Sprint ENEM",
  "/revisoes": "Revisões",
  "/diagnostico": "Diagnóstico",
  "/ia": "IA",
  "/redacao": "Redação",
  "/simulados": "Simulados",
  "/ranking": "Ranking",
  "/conquistas": "Conquistas",
  "/certificados": "Certificados",
  "/metas": "Metas",
  "/roadmap": "Roadmap",
  "/recompensas": "Loja",
  "/comunidade": "Comunidade",
  "/automacoes": "Automações",
  "/marca": "Marca",
};

// Rotas avulsas (fora do grupo "Ferramentas") com rótulo legível.
const STANDALONE_ROUTES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/perfil": "Perfil",
  "/notificacoes": "Notificações",
  "/onboarding": "Onboarding",
  "/checkout": "Checkout",
  "/pricing": "Planos",
  "/premium": "Premium",
  "/indicacoes": "Indicações",
  "/responsavel": "Responsável",
  "/eventos": "Eventos",
  "/busca": "Busca",
  "/resultado": "Resultado",
  "/aula": "Aula",
  "/auth": "Entrar",
};

type Crumb = { label: string; to?: string };

function buildTrail(pathname: string): Crumb[] {
  // Home não exibe breadcrumb.
  if (pathname === "/" || pathname === "") return [];

  // Admin: /admin, /admin/usuarios, etc.
  if (pathname.startsWith("/admin")) {
    const trail: Crumb[] = [{ label: "Início", to: "/" }, { label: "Admin", to: "/admin" }];
    if (pathname !== "/admin") {
      const rest = pathname.replace(/^\/admin\.?/, "").replace(/^\//, "");
      if (rest) trail.push({ label: rest.charAt(0).toUpperCase() + rest.slice(1) });
    }
    return trail;
  }

  if (TOOL_ROUTES[pathname]) {
    return [
      { label: "Início", to: "/" },
      { label: TOOLS_GROUP_LABEL },
      { label: TOOL_ROUTES[pathname] },
    ];
  }

  if (STANDALONE_ROUTES[pathname]) {
    return [{ label: "Início", to: "/" }, { label: STANDALONE_ROUTES[pathname] }];
  }

  // Fallback genérico — segmenta a URL.
  const segments = pathname.split("/").filter(Boolean);
  const trail: Crumb[] = [{ label: "Início", to: "/" }];
  segments.forEach((seg, i) => {
    const isLast = i === segments.length - 1;
    const path = "/" + segments.slice(0, i + 1).join("/");
    const label = decodeURIComponent(seg).replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    trail.push({ label, to: isLast ? undefined : path });
  });
  return trail;
}

export function Breadcrumbs() {
  const { pathname } = useLocation();
  const trail = buildTrail(pathname);

  if (trail.length === 0) return null;

  return (
    <nav
      aria-label="Trilha de navegação"
      className="border-b border-border/40 bg-background/40 backdrop-blur-sm"
    >
      <ol
        className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex items-center gap-1 text-xs sm:text-sm text-muted-foreground overflow-x-auto whitespace-nowrap scrollbar-none"
      >
        {trail.map((crumb, i) => {
          const isLast = i === trail.length - 1;
          const isHome = i === 0;
          return (
            <li key={`${crumb.label}-${i}`} className="flex items-center gap-1 shrink-0">
              {i > 0 && (
                <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/60" aria-hidden="true" />
              )}
              {isLast || !crumb.to ? (
                <span
                  aria-current={isLast ? "page" : undefined}
                  className={isLast ? "font-semibold text-foreground" : ""}
                >
                  {isHome ? (
                    <span className="inline-flex items-center gap-1">
                      <Home className="w-3.5 h-3.5" aria-hidden="true" />
                      {crumb.label}
                    </span>
                  ) : (
                    crumb.label
                  )}
                </span>
              ) : (
                <Link
                  to={crumb.to as string}
                  // @ts-expect-error — dynamic route from breadcrumb registry
                  className="hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm px-1 -mx-1"
                >
                  {isHome ? (
                    <span className="inline-flex items-center gap-1">
                      <Home className="w-3.5 h-3.5" aria-hidden="true" />
                      {crumb.label}
                    </span>
                  ) : (
                    crumb.label
                  )}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
