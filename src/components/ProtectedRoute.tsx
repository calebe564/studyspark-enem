import { Navigate, useLocation } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import type { ReactNode } from "react";
import { useRoles } from "@/hooks/useRoles";
import { defaultDashboardFor } from "@/lib/roles";
import type { AppRole } from "@/lib/roles";

type ProtectedRouteProps = {
  children: ReactNode;
  /**
   * Papéis permitidos. Se vazio, basta estar autenticado.
   * Ex.: ["admin"] / ["teacher"] / ["student"]
   */
  allow?: AppRole[];
  /** Para onde mandar quem não está logado. Default: /auth */
  loginPath?: string;
  /**
   * Para onde mandar usuários autenticados que NÃO têm o papel.
   * Default: dashboard padrão do papel primário do usuário.
   */
  fallbackPath?: string;
};

/**
 * Guarda única para rotas protegidas por autenticação + papel.
 * - Não autenticado → /auth?redirect=<url-atual>
 * - Sem o papel exigido → redireciona para o dashboard correspondente
 *   (admin nunca cai no dashboard do aluno e vice-versa).
 */
export function ProtectedRoute({
  children,
  allow,
  loginPath = "/auth",
  fallbackPath,
}: ProtectedRouteProps) {
  const { user, roles, primary, hasAnyRole, loading, rolesResolved, rolesError } = useRoles();
  const location = useLocation();

  const pending = loading || (!!user && rolesResolved === false);

  if (pending) {

    return (
      <div
        className="min-h-screen flex items-center justify-center"
        aria-busy="true"
        aria-live="polite"
      >
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <Loader2 className="w-6 h-6 animate-spin" />
          <span className="text-sm">Verificando permissões…</span>
        </div>
      </div>
    );
  }

  if (!user) {
    // Já estamos na tela de login: não redirecionar (evita loop infinito).
    if (location.pathname === loginPath) return null;
    const safePath = `${location.pathname}${location.searchStr ?? ""}`;
    const redirect =
      safePath.startsWith("/") && !safePath.startsWith("//") && !safePath.startsWith(loginPath)
        ? safePath
        : "/";
    return <Navigate to={loginPath} search={{ redirect }} replace />;
  }

  if (rolesError) {
    // Falha ao carregar papéis: não expulsar o usuário (evita ping-pong).
    return <>{children}</>;
  }

  if (allow && allow.length > 0 && !hasAnyRole(allow)) {
    const dest = fallbackPath ?? defaultDashboardFor(primary);
    // Evita loop redirecionando para a própria URL
    if (dest === location.pathname || location.pathname === "/unauthorized") {
      return dest === "/unauthorized" || location.pathname === "/unauthorized" ? (
        <>{children}</>
      ) : (
        <Navigate to="/unauthorized" replace />
      );
    }
    return <Navigate to={dest} replace />;
  }


  void roles;
  return <>{children}</>;
}
