/**
 * Testes de comportamento do <ProtectedRoute />.
 *
 * Cobrimos os 4 caminhos críticos para CADA role:
 *  1) loading              → renderiza o spinner "Verificando permissões…"
 *  2) sem usuário          → <Navigate to="/auth" search={{redirect}} replace />
 *  3) usuário sem o papel  → <Navigate to={defaultDashboardFor(primary)} replace />
 *  4) usuário com o papel  → renderiza children
 *
 * Estratégia: mockamos `useRoles` (controle de papel/loading) e o `Navigate`
 * de @tanstack/react-router (captura para asserção), evitando montar todo o
 * router em jsdom.
 *
 * Rodar: bunx vitest run tests/protected-route.test.tsx
 */
// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

// --- Mocks ----------------------------------------------------------------

const navigateSpy = vi.fn();

vi.mock("@tanstack/react-router", () => ({
  Navigate: (props: { to: string; search?: unknown; replace?: boolean }) => {
    navigateSpy(props);
    return <div data-testid="navigate" data-to={props.to} />;
  },
  useLocation: () => ({ pathname: "/area-protegida", searchStr: "" }),
}));

const rolesState: {
  user: { id: string } | null;
  roles: string[];
  primary: string | null;
  loading: boolean;
} = { user: null, roles: [], primary: null, loading: false };

vi.mock("@/hooks/useRoles", () => ({
  useRoles: () => ({
    ...rolesState,
    hasAnyRole: (list: string[]) => list.some((r) => rolesState.roles.includes(r)),
  }),
}));

// Importa DEPOIS dos mocks.
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { defaultDashboardFor, type AppRole } from "@/lib/roles";

function setRoles(partial: Partial<typeof rolesState>) {
  Object.assign(rolesState, partial);
}

beforeEach(() => {
  navigateSpy.mockReset();
  setRoles({ user: null, roles: [], primary: null, loading: false });
  cleanup();
});

// --- Tests ----------------------------------------------------------------

describe("ProtectedRoute — estado de carregamento", () => {
  it("mostra spinner enquanto loading=true", () => {
    setRoles({ loading: true });
    render(
      <ProtectedRoute allow={["student"]}>
        <div>conteudo</div>
      </ProtectedRoute>,
    );
    expect(screen.getByText(/Verificando permissões/i)).toBeTruthy();
    expect(navigateSpy).not.toHaveBeenCalled();
  });
});

describe("ProtectedRoute — usuário não autenticado", () => {
  it("redireciona para /auth preservando o redirect", () => {
    setRoles({ user: null });
    render(
      <ProtectedRoute allow={["student"]}>
        <div>conteudo</div>
      </ProtectedRoute>,
    );
    expect(navigateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "/auth",
        replace: true,
        search: { redirect: "/area-protegida" },
      }),
    );
  });

  it("respeita loginPath custom", () => {
    setRoles({ user: null });
    render(
      <ProtectedRoute allow={["admin"]} loginPath="/admin/login">
        <div>x</div>
      </ProtectedRoute>,
    );
    expect(navigateSpy).toHaveBeenCalledWith(
      expect.objectContaining({ to: "/admin/login" }),
    );
  });
});

describe("ProtectedRoute — autorização por papel (matrix)", () => {
  const matrix: Array<{
    allow: AppRole[];
    userRole: AppRole;
    expectAllowed: boolean;
  }> = [
    // student só pode entrar em rota allow=[student]
    { allow: ["student"], userRole: "student", expectAllowed: true },
    { allow: ["student"], userRole: "teacher", expectAllowed: false },
    { allow: ["student"], userRole: "admin", expectAllowed: false },
    { allow: ["student"], userRole: "super_admin", expectAllowed: false },
    // teacher
    { allow: ["teacher"], userRole: "teacher", expectAllowed: true },
    { allow: ["teacher"], userRole: "student", expectAllowed: false },
    { allow: ["teacher"], userRole: "admin", expectAllowed: false },
    // admin area
    { allow: ["admin", "super_admin"], userRole: "admin", expectAllowed: true },
    { allow: ["admin", "super_admin"], userRole: "super_admin", expectAllowed: true },
    { allow: ["admin", "super_admin"], userRole: "teacher", expectAllowed: false },
    { allow: ["admin", "super_admin"], userRole: "student", expectAllowed: false },
  ];

  it.each(matrix)(
    "allow=$allow userRole=$userRole → allowed=$expectAllowed",
    ({ allow, userRole, expectAllowed }) => {
      setRoles({
        user: { id: "u1" },
        roles: [userRole],
        primary: userRole,
      });

      render(
        <ProtectedRoute allow={allow}>
          <div data-testid="protected-content">ok</div>
        </ProtectedRoute>,
      );

      if (expectAllowed) {
        expect(screen.getByTestId("protected-content")).toBeTruthy();
        expect(navigateSpy).not.toHaveBeenCalled();
      } else {
        expect(screen.queryByTestId("protected-content")).toBeNull();
        expect(navigateSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            to: defaultDashboardFor(userRole),
            replace: true,
          }),
        );
      }
    },
  );
});

describe("ProtectedRoute — sem allow exige apenas autenticação", () => {
  it("renderiza children para qualquer papel autenticado", () => {
    setRoles({ user: { id: "u1" }, roles: ["student"], primary: "student" });
    render(
      <ProtectedRoute>
        <div data-testid="ok">ok</div>
      </ProtectedRoute>,
    );
    expect(screen.getByTestId("ok")).toBeTruthy();
    expect(navigateSpy).not.toHaveBeenCalled();
  });
});

describe("ProtectedRoute — fallbackPath custom e proteção anti-loop", () => {
  it("usa fallbackPath quando informado", () => {
    setRoles({ user: { id: "u1" }, roles: ["student"], primary: "student" });
    render(
      <ProtectedRoute allow={["admin"]} fallbackPath="/sem-acesso">
        <div>x</div>
      </ProtectedRoute>,
    );
    expect(navigateSpy).toHaveBeenCalledWith(
      expect.objectContaining({ to: "/sem-acesso", replace: true }),
    );
  });

  it("redireciona para /unauthorized se destino == rota atual (evita loop)", () => {
    // useLocation mockado devolve pathname=/area-protegida
    setRoles({ user: { id: "u1" }, roles: ["student"], primary: "student" });
    render(
      <ProtectedRoute allow={["admin"]} fallbackPath="/area-protegida">
        <div>x</div>
      </ProtectedRoute>,
    );
    expect(navigateSpy).toHaveBeenCalledWith(
      expect.objectContaining({ to: "/unauthorized", replace: true }),
    );
  });
});
