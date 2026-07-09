/**
 * E2E-simulado do FreeTrialOverlay para rotas do professor.
 *
 * Garante que, mesmo SEM Premium e após 3 dias de conta criada, usuários com
 * papel staff/teacher NUNCA são bloqueados nas rotas críticas do professor:
 *   - /professor
 *   - /dashboard-professor/turmas
 *   - /lives
 *
 * Também valida o caso oposto: um aluno (sem staff) nessas mesmas rotas
 * DEVE ser bloqueado — protegendo contra regressões que "liberem geral".
 *
 * Rodar: bunx vitest run tests/free-trial-routes-e2e.test.tsx
 */
// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, cleanup } from "@testing-library/react";

// --- Mocks configuráveis --------------------------------------------------

const routerState = { pathname: "/professor" };

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
  useLocation: () => ({ pathname: routerState.pathname }),
}));

vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));

const authState: { user: { id: string; created_at: string } | null; loading: boolean } = {
  user: { id: "u1", created_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString() },
  loading: false,
};
const subState = { isPremium: false, loading: false };
const rolesState: { roles: string[]; loading: boolean } = { roles: [], loading: false };

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => authState }));
vi.mock("@/hooks/useSubscription", () => ({ useSubscription: () => subState }));
vi.mock("@/hooks/useRoles", () => ({
  useRoles: () => ({
    ...rolesState,
    hasAnyRole: (list: string[]) => list.some((r) => rolesState.roles.includes(r)),
  }),
}));

import { FreeTrialOverlay } from "@/components/FreeTrialOverlay";

const TEACHER_ROUTES = ["/professor", "/dashboard-professor/turmas", "/lives"] as const;

function isBlocked(container: HTMLElement): boolean {
  return !!container.querySelector('[role="dialog"][aria-labelledby="free-trial-paywall-title"]');
}

beforeEach(() => {
  cleanup();
  document.body.style.overflow = "";
  routerState.pathname = "/professor";
  rolesState.roles = [];
  rolesState.loading = false;
  subState.isPremium = false;
  subState.loading = false;
  authState.loading = false;
  authState.user = { id: "u1", created_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString() };
});

describe("E2E — rotas do professor não são bloqueadas para staff sem Premium (após 3 dias)", () => {
  for (const role of ["teacher", "moderator", "admin", "super_admin"] as const) {
    describe(`papel ${role}`, () => {
      it.each(TEACHER_ROUTES)("rota %s → NÃO bloqueia", (pathname) => {
        routerState.pathname = pathname;
        rolesState.roles = [role];
        const { container } = render(<FreeTrialOverlay />);
        expect(isBlocked(container)).toBe(false);
      });
    });
  }

  it.each(TEACHER_ROUTES)(
    "aluno + teacher (duplo papel) sem Premium em %s → NÃO bloqueia",
    (pathname) => {
      routerState.pathname = pathname;
      rolesState.roles = ["student", "teacher"];
      const { container } = render(<FreeTrialOverlay />);
      expect(isBlocked(container)).toBe(false);
    },
  );
});

describe("E2E — regressão inversa: aluno puro nas mesmas rotas continua bloqueado", () => {
  it.each(TEACHER_ROUTES)("aluno sem Premium após 3 dias em %s → bloqueia", (pathname) => {
    routerState.pathname = pathname;
    rolesState.roles = ["student"];
    const { container } = render(<FreeTrialOverlay />);
    expect(isBlocked(container)).toBe(true);
  });
});

describe("E2E — fail-safe: enquanto papéis carregam, nenhuma rota do professor pisca paywall", () => {
  it.each(TEACHER_ROUTES)("rolesLoading=true em %s → NÃO renderiza", (pathname) => {
    routerState.pathname = pathname;
    rolesState.roles = [];
    rolesState.loading = true;
    const { container } = render(<FreeTrialOverlay />);
    expect(isBlocked(container)).toBe(false);
  });
});
