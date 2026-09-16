/**
 * Validação estática do Navbar desktop.
 *
 * Garante que não existem gaps/fragmentos vazios no nav desktop em ambos os
 * estados (logado e deslogado), olhando diretamente para o JSX fonte de
 * src/components/Navbar.tsx. Não exige JSDOM/testing-library.
 *
 * Como rodar:
 *   bunx vitest run tests/navbar-desktop.test.ts
 */
import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const SRC = resolve(process.cwd(), "src/components/Navbar.tsx");
let source = "";

beforeAll(() => {
  source = readFileSync(SRC, "utf8");
});

describe("Navbar desktop — sem gaps ou fragmentos vazios", () => {
  it("não contém fragmentos JSX vazios `<></>`", () => {
    // Match <>...</> onde o conteúdo é apenas whitespace/comentários.
    const emptyFragment = /<>\s*(\{\s*\/\*[^*]*\*\/\s*\})?\s*<\/>/g;
    const matches = source.match(emptyFragment) ?? [];
    expect(matches, `Fragmentos vazios encontrados:\n${matches.join("\n")}`).toHaveLength(0);
  });

  it("não contém divs primary-nav vazias quando o usuário está deslogado", () => {
    // O bloco do primary-nav inteiro deve ser gated por `{user && (` —
    // não pode existir um <div className="hidden md:flex"> renderizado
    // incondicionalmente com filhos `{user && (...)}` (que vira gap quando deslogado).
    const block =
      /\{user && \(\s*<div className="hidden md:flex items-center gap-4 lg:gap-6 text-sm font-medium shrink-0">/;
    expect(source).toMatch(block);

    // E NÃO existe a versão antiga (div incondicional + fragmento interno):
    const legacy = /<div className="hidden md:flex[^"]*">\s*\n\s*\{user && \(\s*<>/;
    expect(source).not.toMatch(legacy);
  });

  it("itens opcionais do cluster direito são gated por `{user && ...}`", () => {
    // NotificationBell só renderiza para logados
    expect(source).toMatch(/\{user && <NotificationBell \/>\}/);
    // Popover de Ferramentas só renderiza para logados
    expect(source).toMatch(/\{user && \(\s*<Popover open=\{moreOpen\}/);
  });

  it("usa gaps consistentes em md→lg no <nav> e nos clusters", () => {
    // Container nav — o <nav> pode ter outros atributos (id, aria-label) antes
    // do className e estar quebrado em várias linhas, então validamos a
    // presença do gap dentro do bloco de abertura do <nav>.
    const navOpen = source.match(/<nav[\s\S]*?>/);
    expect(navOpen, "bloco de abertura do <nav> não encontrado").toBeTruthy();
    expect(navOpen![0]).toMatch(/gap-2 md:gap-4/);
    // Primary nav
    expect(source).toMatch(/gap-4 lg:gap-6 text-sm font-medium shrink-0/);
    // Cluster direito
    expect(source).toMatch(/flex items-center gap-2 lg:gap-3 shrink-0/);
  });

  it("snapshot da estrutura desktop relevante", () => {
    // Captura apenas o trecho do <nav> até o final do </nav> para snapshot
    // estável e independente do resto do arquivo.
    const navMatch = source.match(/<nav[\s\S]*?<\/nav>/);
    expect(navMatch, "bloco <nav> não encontrado").toBeTruthy();
    expect(navMatch![0]).toMatchSnapshot();
  });
});
