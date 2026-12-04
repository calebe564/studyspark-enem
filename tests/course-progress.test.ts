/**
 * Progresso de curso (src/lib/course-progress.functions.ts): percentual de
 * conclusão e regra de emissão do certificado (100% das aulas publicadas).
 */
import { describe, it, expect } from "vitest";
import { computeProgressPercent, isCourseComplete } from "@/lib/course-progress.functions";

describe("computeProgressPercent", () => {
  it("calcula o percentual arredondado", () => {
    expect(computeProgressPercent(10, 0)).toBe(0);
    expect(computeProgressPercent(10, 5)).toBe(50);
    expect(computeProgressPercent(3, 1)).toBe(33);
    expect(computeProgressPercent(3, 2)).toBe(67);
    expect(computeProgressPercent(4, 4)).toBe(100);
  });
  it("não divide por zero e trava em 100", () => {
    expect(computeProgressPercent(0, 0)).toBe(0);
    expect(computeProgressPercent(2, 5)).toBe(100);
  });
});

describe("isCourseComplete", () => {
  it("só completa com aulas e todas concluídas", () => {
    expect(isCourseComplete(5, 5)).toBe(true);
    expect(isCourseComplete(5, 4)).toBe(false);
    expect(isCourseComplete(0, 0)).toBe(false);
  });
});
