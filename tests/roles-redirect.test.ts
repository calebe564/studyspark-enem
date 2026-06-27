/**
 * Testes unitários do contrato de redirecionamento por papel.
 *
 * Garante que:
 *  - `primaryRole` escolhe o papel de MAIOR privilégio quando o usuário possui múltiplos.
 *  - `defaultDashboardFor` (equivalente ao "redirectByRole") devolve o destino
 *     correto para CADA papel suportado e para um usuário sem papel.
 *  - `rolePriority` mantém a hierarquia esperada (super_admin < admin < ... < student).
 *
 * Rodar: bunx vitest run tests/roles-redirect.test.ts
 */
import { describe, it, expect } from "vitest";
import {
  ROLE_HIERARCHY,
  defaultDashboardFor,
  primaryRole,
  rolePriority,
  type AppRole,
} from "@/lib/roles";

describe("redirectByRole — defaultDashboardFor", () => {
  const cases: Array<[AppRole | null, string]> = [
    ["super_admin", "/admin"],
    ["admin", "/admin"],
    ["moderator", "/admin"],
    ["teacher", "/professor"],
    ["student", "/dashboard"],
    [null, "/dashboard"],
  ];

  it.each(cases)("role=%s → %s", (role, dest) => {
    expect(defaultDashboardFor(role)).toBe(dest);
  });

  it("admin NUNCA é redirecionado para área do aluno", () => {
    for (const r of ["super_admin", "admin", "moderator"] as AppRole[]) {
      expect(defaultDashboardFor(r)).not.toBe("/dashboard");
    }
  });

  it("aluno NUNCA é redirecionado para área admin/professor", () => {
    expect(defaultDashboardFor("student")).toBe("/dashboard");
    expect(defaultDashboardFor("student")).not.toMatch(/^\/admin/);
    expect(defaultDashboardFor("student")).not.toMatch(/^\/professor/);
  });
});

describe("primaryRole — escolhe o de maior privilégio", () => {
  it("retorna null quando o array está vazio", () => {
    expect(primaryRole([])).toBeNull();
  });

  it("super_admin vence admin/teacher/student", () => {
    expect(primaryRole(["student", "teacher", "admin", "super_admin"])).toBe(
      "super_admin",
    );
  });

  it("admin vence teacher/student", () => {
    expect(primaryRole(["student", "teacher", "admin"])).toBe("admin");
  });

  it("teacher vence student", () => {
    expect(primaryRole(["student", "teacher"])).toBe("teacher");
  });

  it("preserva o único papel quando há apenas um", () => {
    for (const r of ROLE_HIERARCHY) {
      expect(primaryRole([r])).toBe(r);
    }
  });
});

describe("rolePriority — hierarquia consistente", () => {
  it("super_admin tem prioridade menor (maior privilégio) que admin", () => {
    expect(rolePriority("super_admin")).toBeLessThan(rolePriority("admin"));
  });

  it("ordem completa: super_admin < admin < moderator < teacher < student", () => {
    const order: AppRole[] = [
      "super_admin",
      "admin",
      "moderator",
      "teacher",
      "student",
    ];
    for (let i = 0; i < order.length - 1; i++) {
      expect(rolePriority(order[i])).toBeLessThan(rolePriority(order[i + 1]));
    }
  });

  it("papel desconhecido cai para 99 (fim da fila)", () => {
    // @ts-expect-error — testando fallback defensivo
    expect(rolePriority("ghost")).toBe(99);
  });
});

describe("integração primaryRole + defaultDashboardFor", () => {
  it("usuário com [student, teacher, admin] cai em /admin", () => {
    expect(defaultDashboardFor(primaryRole(["student", "teacher", "admin"]))).toBe(
      "/admin",
    );
  });

  it("usuário só com teacher cai em /professor", () => {
    expect(defaultDashboardFor(primaryRole(["teacher"]))).toBe("/professor");
  });

  it("usuário só com student cai em /dashboard", () => {
    expect(defaultDashboardFor(primaryRole(["student"]))).toBe("/dashboard");
  });
});
