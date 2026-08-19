import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getMyRoles } from "@/lib/roles.functions";
import {
  type AppRole,
  defaultDashboardFor,
  primaryRole as resolvePrimary,
} from "@/lib/roles";
import { useAuth } from "@/hooks/useAuth";

/**
 * Hook para obter os papéis do usuário autenticado.
 * IMPORTANTE: Decisões de segurança DEVEM ser tomadas no backend - este
 * hook é apenas para UI (esconder/mostrar botões, redirecionar).
 */
export function useRoles() {
  const { user, loading: authLoading } = useAuth();
  const fetchRoles = useServerFn(getMyRoles);

  const query = useQuery({
    queryKey: ["my-roles", user?.id],
    enabled: !!user && !authLoading,
    queryFn: () => fetchRoles(),
    staleTime: 60_000,
  });

  const roles: AppRole[] = query.data?.roles ?? [];
  const primary = query.data?.primary ?? resolvePrimary(roles);

  const hasRole = (role: AppRole) => roles.includes(role);
  const hasAnyRole = (list: AppRole[]) => list.some((r) => roles.includes(r));

  // A sessão/papéis só são considerados "resolvidos" quando:
  //  - não há usuário (nada a carregar), ou
  //  - a query terminou (sucesso ou erro).
  const rolesResolved = !authLoading && (!user || query.isSuccess || query.isError);

  return {
    user,
    roles,
    primary,
    isSuperAdmin: hasRole("super_admin"),
    isAdmin: hasAnyRole(["super_admin", "admin"]),
    isTeacher: hasAnyRole(["super_admin", "admin", "teacher"]),
    isStudent: hasAnyRole(["super_admin", "admin", "teacher", "student"]),
    hasRole,
    hasAnyRole,
    defaultDashboard: defaultDashboardFor(primary),
    rolesResolved,
    rolesError: query.isError,
    loading: authLoading || (!!user && !query.isSuccess && !query.isError),
  };
}

