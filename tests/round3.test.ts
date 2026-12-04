/**
 * Terceira rodada Provas Pro (2026-12-04): helpers puros das correções.
 * - isValidCertificateCode: verificação pública de certificado.
 * - isStoragePath: file_url de material é caminho do bucket ou URL.
 * - isValidCPF: dígito verificador do CPF do diretor (M-8).
 */
import { describe, it, expect } from "vitest";
import { isValidCertificateCode } from "@/lib/certificate-verify.functions";
import { isStoragePath } from "@/lib/my-courses.functions";
import { isValidCPF } from "@/lib/school-requests.functions";

describe("isValidCertificateCode", () => {
  it("aceita o formato PRVZ-XXXXXXXX (hex maiúsculo)", () => {
    expect(isValidCertificateCode("PRVZ-1A2B3C4D")).toBe(true);
    expect(isValidCertificateCode("prvz-1a2b3c4d")).toBe(true);
    expect(isValidCertificateCode("  PRVZ-ABCDEF12  ")).toBe(true);
  });
  it("rejeita formato errado", () => {
    expect(isValidCertificateCode("PRVZ-123")).toBe(false);
    expect(isValidCertificateCode("PRVZ-1A2B3C4G")).toBe(false);
    expect(isValidCertificateCode("PRVZ-1A2B3C4D5E")).toBe(false);
    expect(isValidCertificateCode("XYZ-1A2B3C4D")).toBe(false);
    expect(isValidCertificateCode("")).toBe(false);
  });
});

describe("isStoragePath", () => {
  it("caminho do bucket não é URL", () => {
    expect(isStoragePath("professor-1/curso-2/aula-3/material.pdf")).toBe(true);
    expect(isStoragePath("user123/library/arquivo.pdf")).toBe(true);
  });
  it("URL externa não é caminho de storage", () => {
    expect(isStoragePath("https://exemplo.com/arquivo.pdf")).toBe(false);
    expect(isStoragePath("http://exemplo.com/a.pdf")).toBe(false);
  });
  it("vazio/nulo não é caminho", () => {
    expect(isStoragePath(null)).toBe(false);
    expect(isStoragePath(undefined)).toBe(false);
    expect(isStoragePath("")).toBe(false);
  });
});

describe("isValidCPF", () => {
  it("aceita CPF válido com e sem formatação", () => {
    expect(isValidCPF("52998224725")).toBe(true);
    expect(isValidCPF("529.982.247-25")).toBe(true);
  });
  it("rejeita dígito verificador errado", () => {
    expect(isValidCPF("52998224726")).toBe(false);
    expect(isValidCPF("52998224715")).toBe(false);
  });
  it("rejeita repetidos, curtos e lixo", () => {
    expect(isValidCPF("11111111111")).toBe(false);
    expect(isValidCPF("00000000000")).toBe(false);
    expect(isValidCPF("123456789")).toBe(false);
    expect(isValidCPF("")).toBe(false);
    expect(isValidCPF("abcdefghijk")).toBe(false);
  });
});
