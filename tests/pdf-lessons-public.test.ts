/**
 * Parte C Provas Pro (2026-12-04): PDFs do ENEM servidos como arquivos
 * estáticos do app (public/pdfs-enem/) — o resolver de URL do PDF da aula
 * aceita o caminho público direto e mantém a URL assinada do bucket para
 * os demais pdf_path.
 */
import { describe, it, expect } from "vitest";
import {
  isPublicPdfPath,
  isStoragePath,
  resolvePublicPdfUrl,
} from "@/lib/my-courses.functions";

describe("isPublicPdfPath", () => {
  it("aceita o caminho público /pdfs-enem/...", () => {
    expect(isPublicPdfPath("/pdfs-enem/biologia/01-citologia.pdf")).toBe(true);
  });
  it("aceita o caminho com prefixo public/", () => {
    expect(isPublicPdfPath("public/pdfs-enem/biologia/01-citologia.pdf")).toBe(true);
  });
  it("rejeita caminho do bucket", () => {
    expect(isPublicPdfPath("professor/curso/aula/arquivo.pdf")).toBe(false);
  });
  it("rejeita URL externa e valores vazios", () => {
    expect(isPublicPdfPath("https://exemplo.com/aula.pdf")).toBe(false);
    expect(isPublicPdfPath(null)).toBe(false);
    expect(isPublicPdfPath(undefined)).toBe(false);
    expect(isPublicPdfPath("")).toBe(false);
  });
});

describe("resolvePublicPdfUrl", () => {
  it("normaliza public/pdfs-enem/... para /pdfs-enem/...", () => {
    expect(resolvePublicPdfUrl("public/pdfs-enem/fisica/01-cinematica.pdf")).toBe(
      "/pdfs-enem/fisica/01-cinematica.pdf",
    );
  });
  it("mantém /pdfs-enem/... como está", () => {
    expect(resolvePublicPdfUrl("/pdfs-enem/quimica/02-ligacoes.pdf")).toBe(
      "/pdfs-enem/quimica/02-ligacoes.pdf",
    );
  });
});

describe("coexistência com o caminho do bucket", () => {
  it("o caminho público não é tratado como URL externa por isStoragePath", () => {
    // isStoragePath só distingue URL externa (http) de caminho; o resolver
    // de PDF decide entre público e bucket antes de assinar.
    expect(isStoragePath("/pdfs-enem/biologia/01-citologia.pdf")).toBe(true);
    expect(isStoragePath("https://youtu.be/abc")).toBe(false);
  });
});
