/**
 * Testes do <FreeTrialOverlay />.
 *
 * Regra de negócio:
 *  - Bloqueia apenas alunos autenticados, sem Premium, após 3 dias de trial,
 *    em rotas não permitidas.
 *  - Professores, moderadores, admins e super_admins NUNCA são bloqueados,
 *    independentemente do status de assinatura.
 *  - Enquanto qualquer fonte (auth/sub/roles) estiver carregando, não renderiza.
 *
 * Rodar: bunx vitest run tests/free-trial-overlay.test.tsx
 */
// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, cleanup } from "@testing-library/react";

// --- Mocks ----------------------------------------------------------------

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
  useLocation: () => ({ pathname: "/dashboard" }),
}));

vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));

const authState: { user: { id: string; created_at: string } | null; loading: boolean } = {
  user: null,
  loading: false,
};
const subState: { isPremium: boolean; loading: boolean } = { isPremium: false, loading: false };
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

const OLD_DATE = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(); // 5d atrás
const FRESH_DATE = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(); // 1d atrás

function setup(opts: {
  user?: { created_at: string } | null;
  authLoading?: boolean;
  isPremium?: boolean;
  subLoading?: boolean;
  roles?: string[];
  rolesLoading?: boolean;
}) {
  authState.user = opts.user === null ? null : { id: "u1", created_at: opts.user?.created_at ?? OLD_DATE };
  authState.loading = opts.authLoading ?? false;
  subState.isPremium = opts.isPremium ?? false;
  subState.loading = opts.subLoading ?? false;
  rolesState.roles = opts.roles ?? [];
  rolesState.loading = opts.rolesLoading ?? false;
}

function isBlocked(container: HTMLElement): boolean {
  return !!container.querySelector('[role="dialog"][aria-labelledby="free-trial-paywall-title"]');
}

beforeEach(() => {
  cleanup();
  document.body.style.overflow = "";
});

// --- Casos ----------------------------------------------------------------

describe("FreeTrialOverlay — bloqueia aluno com trial expirado", () => {
  it("aluno sem Premium após 3 dias → bloqueia", () => {
    setup({ roles: ["student"] });
    const { container } = render(<FreeTrialOverlay />);
    expect(isBlocked(container)).toBe(true);
  });

  it("aluno com Premium após 3 dias → NÃO bloqueia", () => {
    setup({ roles: ["student"], isPremium: true });
    const { container } = render(<FreeTrialOverlay />);
    expect(isBlocked(container)).toBe(false);
  });

  it("aluno dentro dos 3 dias → NÃO bloqueia", () => {
    setup({ roles: ["student"], user: { created_at: FRESH_DATE } });
    const { container } = render(<FreeTrialOverlay />);
    expect(isBlocked(container)).toBe(false);
  });

  it("usuário sem papel atribuído (fallback aluno) → bloqueia após 3 dias", () => {
    setup({ roles: [] });
    const { container } = render(<FreeTrialOverlay />);
    expect(isBlocked(container)).toBe(true);
  });
});

describe("FreeTrialOverlay — NUNCA bloqueia staff (regra por papel)", () => {
  const staffRoles = ["teacher", "moderator", "admin", "super_admin"] as const;

  it.each(staffRoles)("papel %s sem Premium após 3 dias → NÃO bloqueia", (role) => {
    setup({ roles: [role] });
    const { container } = render(<FreeTrialOverlay />);
    expect(isBlocked(container)).toBe(false);
  });

  it.each(staffRoles)("papel %s com Premium → NÃO bloqueia", (role) => {
    setup({ roles: [role], isPremium: true });
    const { container } = render(<FreeTrialOverlay />);
    expect(isBlocked(container)).toBe(false);
  });

  it("aluno + professor (papel duplo) → NÃO bloqueia (staff prevalece)", () => {
    setup({ roles: ["student", "teacher"] });
    const { container } = render(<FreeTrialOverlay />);
    expect(isBlocked(container)).toBe(false);
  });
});

describe("FreeTrialOverlay — fail-safe durante carregamento", () => {
  it("authLoading=true → NÃO renderiza (sem flash)", () => {
    setup({ roles: ["student"], authLoading: true });
    const { container } = render(<FreeTrialOverlay />);
    expect(isBlocked(container)).toBe(false);
  });

  it("subLoading=true → NÃO renderiza", () => {
    setup({ roles: ["student"], subLoading: true });
    const { container } = render(<FreeTrialOverlay />);
    expect(isBlocked(container)).toBe(false);
  });

  it("rolesLoading=true → NÃO renderiza (evita flash para staff)", () => {
    setup({ roles: [], rolesLoading: true });
    const { container } = render(<FreeTrialOverlay />);
    expect(isBlocked(container)).toBe(false);
  });

  it("usuário deslogado → NÃO renderiza", () => {
    setup({ user: null });
    const { container } = render(<FreeTrialOverlay />);
    expect(isBlocked(container)).toBe(false);
  });
});
