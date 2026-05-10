/**
 * Garante o fechamento via ESC e a restauração de foco do menu de
 * Ferramentas (Popover desktop) e do menu mobile (Sheet).
 *
 * Estilo: validação estática do JSX fonte — alinhado com os outros testes
 * do projeto (sem JSDOM/RTL). Detecta regressões caso alguém remova os
 * handlers de ESC, os refs de disparador, ou o useEffect de restauração.
 *
 * Como rodar:
 *   bunx vitest run tests/navbar-escape-focus.test.ts
 */
import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const SRC = resolve(process.cwd(), "src/components/Navbar.tsx");
let source = "";

beforeAll(() => {
  source = readFileSync(SRC, "utf8");
});

describe("Navbar — ESC fecha Popover/Sheet de Ferramentas", () => {
  it("declara refs separadas para o disparador do Popover e da Sheet", () => {
    expect(source).toMatch(/toolsTriggerRef\s*=\s*useRef<HTMLButtonElement>/);
    expect(source).toMatch(/sheetTriggerRef\s*=\s*useRef<HTMLButtonElement>/);
  });

  it("disparadores referenciam suas respectivas refs", () => {
    // Popover trigger
    expect(source).toMatch(/<button\s+ref=\{toolsTriggerRef\}/);
    // Sheet trigger
    expect(source).toMatch(/<button\s+ref=\{sheetTriggerRef\}/);
  });

  it("PopoverContent registra ESC explícito (handler + onEscapeKeyDown)", () => {
    // Handler que faz setMoreOpen(false) ao receber Escape.
    expect(source).toMatch(/handlePopoverKeyDown[\s\S]{0,200}setMoreOpen\(false\)/);
    expect(source).toMatch(/<PopoverContent[\s\S]*?onKeyDown=\{handlePopoverKeyDown\}/);
    expect(source).toMatch(
      /<PopoverContent[\s\S]*?onEscapeKeyDown=\{\(\) => setMoreOpen\(false\)\}/
    );
  });

  it("SheetContent registra ESC explícito (handler + onEscapeKeyDown)", () => {
    expect(source).toMatch(/handleSheetKeyDown[\s\S]{0,200}setMobileSheetOpen\(false\)/);
    expect(source).toMatch(/<SheetContent[\s\S]*?onKeyDown=\{handleSheetKeyDown\}/);
    expect(source).toMatch(
      /<SheetContent[\s\S]*?onEscapeKeyDown=\{\(\) => setMobileSheetOpen\(false\)\}/
    );
  });

  it("ESC dentro da busca do Popover fecha o menu", () => {
    expect(source).toMatch(
      /handleSearchKeyDown[\s\S]*?e\.key === "Escape"[\s\S]*?setMoreOpen\(false\)/
    );
  });

  it("PopoverContent bloqueia o auto-focus do Radix (foco gerenciado por nós)", () => {
    expect(source).toMatch(
      /<PopoverContent[\s\S]*?onCloseAutoFocus=\{\(e\) => e\.preventDefault\(\)\}/
    );
  });

  it("SheetContent bloqueia o auto-focus do Radix (foco gerenciado por nós)", () => {
    expect(source).toMatch(/<SheetContent[\s\S]*?onCloseAutoFocus=\{\(e\)/);
  });
});

describe("Navbar — restauração de foco após fechamento", () => {
  it("useEffect do Popover devolve foco ao toolsTriggerRef ao fechar", () => {
    // Bloco: useEffect(() => { ... toolsTriggerRef.current?.focus(); ... }, [moreOpen])
    const block = source.match(
      /useEffect\(\(\) => \{[\s\S]*?wasOpenRef[\s\S]*?toolsTriggerRef\.current\?\.focus\(\)[\s\S]*?\}, \[moreOpen\]\)/
    );
    expect(block, "useEffect que restaura foco do Popover não encontrado").toBeTruthy();
  });

  it("useEffect da Sheet devolve foco ao sheetTriggerRef ao fechar", () => {
    const block = source.match(
      /useEffect\(\(\) => \{[\s\S]*?sheetWasOpenRef[\s\S]*?sheetTriggerRef\.current\?\.focus\(\)[\s\S]*?\}, \[mobileSheetOpen\]\)/
    );
    expect(block, "useEffect que restaura foco da Sheet não encontrado").toBeTruthy();
  });

  it("dispara restauração de foco apenas se o menu estava aberto antes", () => {
    // Evita roubar foco em montagens iniciais (estado inicial fechado).
    expect(source).toMatch(/wasOpenRef\.current = true/);
    expect(source).toMatch(/sheetWasOpenRef\.current = true/);
  });

  it("SheetTrigger expõe estado para leitores de tela", () => {
    expect(source).toMatch(/aria-haspopup="dialog"/);
    expect(source).toMatch(/aria-expanded=\{mobileSheetOpen\}/);
  });
});
