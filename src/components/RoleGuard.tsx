import type { ReactNode } from "react";
import { useEffect, useRef } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useRoles } from "@/hooks/useRoles";
import type { AppRole } from "@/lib/roles";

type Props = {
  /** Papéis permitidos. Se vazio, basta estar autenticado. */
  allow?: AppRole[];
  /** Para onde redirecionar quando não autenticado. */
  loginPath?: string;
  /** Para onde redirecionar quando autenticado mas sem o papel. */
  unauthorizedPath?: string;
  fallback?: ReactNode;
  children: ReactNode;
};

/**
 * Wrapper de cliente que protege uma área conforme o papel do usuário.
 * Importante: o servidor PRECISA validar de novo via ensureAnyRole — esta
 * camada é apenas para UX (esconder a tela mais cedo).
 */
export function RoleGuard({
  allow,
  loginPath = "/auth",
  unauthorizedPath = "/unauthorized",
  fallback,
  children,
}: Props) {
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { user, roles, loading, hasAnyRole } = useRoles();

  const allowed = !allow || allow.length === 0
    ? !!user
    : !!user && hasAnyRole(allow);

  // Guarda o pathname de origem (não o atual) para o parâmetro ?redirect=
  const originRef = useRef(path);
  const redirectedRef = useRef(false);

  useEffect(() => {
    if (loading) return;
    if (redirectedRef.current) return;
    if (!user) {
      // Já estamos na tela de login: nada a fazer (evita loop infinito).
      if (path === loginPath) return;
      const from = originRef.current;
      const safe =
        from.startsWith("/") && !from.startsWith("//") && !from.startsWith(loginPath)
          ? from
          : "/";
      redirectedRef.current = true;
      navigate({
        to: loginPath as never,
        search: { redirect: safe } as never,
        replace: true,
      });
      return;
    }
    if (!allowed) {
      if (path === unauthorizedPath) return;
      redirectedRef.current = true;
      navigate({ to: unauthorizedPath as never, replace: true });
    }
  }, [user, allowed, loading, navigate, path, loginPath, unauthorizedPath]);

  if (loading || !user || !allowed) {
    return (
      fallback ?? (
        <div className="min-h-screen bg-[#070A14] text-white grid place-items-center">
          <div className="flex items-center gap-3 text-sm text-white/60">
            <div className="w-4 h-4 rounded-full border-2 border-white/20 border-t-white animate-spin" />
            Verificando permissões…
          </div>
        </div>
      )
    );
  }

  // roles é tipado mas não usado diretamente — mantemos disponível via useRoles
  void roles;
  return <>{children}</>;
}
