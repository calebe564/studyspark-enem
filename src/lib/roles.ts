// Tipos e constantes compartilhadas do sistema de papéis (cliente + servidor).
// IMPORTANTE: Papéis são autoridade da fonte ÚNICA — sempre consultados via
// banco (RLS + has_role/has_any_role). Nunca confiar em cache de cliente para
// decisões de segurança.

export type AppRole =
  | "super_admin"
  | "admin"
  | "moderator"
  | "teacher"
  | "student";

// Hierarquia: índice mais baixo = maior privilégio.
export const ROLE_HIERARCHY: AppRole[] = [
  "super_admin",
  "admin",
  "moderator",
  "teacher",
  "student",
];

export function rolePriority(role: AppRole): number {
  const i = ROLE_HIERARCHY.indexOf(role);
  return i === -1 ? 99 : i;
}

export function primaryRole(roles: AppRole[]): AppRole | null {
  if (!roles.length) return null;
  return [...roles].sort((a, b) => rolePriority(a) - rolePriority(b))[0];
}

// Para qual dashboard cada papel deve ser redirecionado após o login.
// Estrutura simplificada: admin → /admin · professor → /professor · aluno → /dashboard
export function defaultDashboardFor(role: AppRole | null): string {
  switch (role) {
    case "super_admin":
    case "admin":
    case "moderator":
      return "/admin";
    case "teacher":
      return "/professor";
    case "student":
      return "/dashboard";
    default:
      return "/dashboard";
  }
}

export const ROLE_LABELS: Record<AppRole, string> = {
  super_admin: "Super Admin",
  admin: "Administrador",
  moderator: "Moderador",
  teacher: "Professor",
  student: "Aluno",
};
