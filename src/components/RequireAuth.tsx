import { Navigate, useLocation } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import type { ReactNode } from "react";
import { useAuth } from "@/hooks/useAuth";

type RequireAuthProps = {
  children: ReactNode;
  /** Para onde redirecionar quando não autenticado. Default: /auth */
  redirectTo?: string;
  /** Componente de loading enquanto verificamos a sessão. */
  fallback?: ReactNode;
};

/**
 * Guard centralizado para rotas protegidas.
 * - Mostra um loader enquanto a sessão é verificada (evita flash de conteúdo).
 * - Redireciona usuários não autenticados para /auth, preservando a URL atual
 *   em `?redirect=` para retornar após o login.
 */
export function RequireAuth({ children, redirectTo = "/auth", fallback }: RequireAuthProps) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <>
        {fallback ?? (
          <div className="min-h-screen flex items-center justify-center" aria-busy="true" aria-live="polite">
            <div className="flex flex-col items-center gap-3 text-muted-foreground">
              <Loader2 className="w-6 h-6 animate-spin" />
              <span className="text-sm">Verificando sua sessão…</span>
            </div>
          </div>
        )}
      </>
    );
  }

  if (!user) {
    // Já estamos na tela de login: não redirecionar (evita loop infinito).
    if (location.pathname === redirectTo) return null;
    // Store only the in-app path (no origin) to prevent open redirects on /auth
    const safePath = `${location.pathname}${location.searchStr ?? ""}`;
    const clean =
      safePath.startsWith("/") && !safePath.startsWith("//") && !safePath.startsWith(redirectTo)
        ? safePath
        : "/";
    return <Navigate to={redirectTo} search={{ redirect: clean } as Record<string, string>} replace />;
  }

  return <>{children}</>;
}
