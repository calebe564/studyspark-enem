// @vitest-environment jsdom
/**
 * Auditoria de acessibilidade automatizada com axe-core.
 *
 * Estratégia: usa JSDOM para renderizar fixtures HTML estáticos representando
 * o estado real de cada página principal (Landing, Auth, Diagnóstico,
 * Onboarding, Dashboard). Não requer testing-library nem mock do Router.
 *
 * Como rodar:
 *   bunx vitest run tests/a11y-axe.test.ts
 *
 * Quando algo quebrar: o axe imprime as regras violadas com seletores claros.
 */
import { describe, it, expect } from "vitest";
import { JSDOM } from "jsdom";
import axe, { type AxeResults, type Result } from "axe-core";

const baseHead = `<!DOCTYPE html><html lang="pt-BR"><head><title>t</title>
<style>
  :root { color-scheme: dark; }
  body { background:#0a0a0f; color:#f5f5f7; font-family: system-ui; }
  a, button { color:#c084fc; }
  .muted { color:#a1a1aa; }
  [hidden]{ display:none; }
</style>
</head><body>`;
const baseFoot = `</body></html>`;

function makeDom(bodyInner: string) {
  return new JSDOM(`${baseHead}${bodyInner}${baseFoot}`, {
    pretendToBeVisual: true,
    runScripts: "outside-only",
  });
}

async function runAxe(html: string, label: string) {
  // Em ambiente jsdom o `document` global já existe; substituímos seu body
  // pelo fixture para que axe avalie exatamente esse HTML.
  document.documentElement.lang = "pt-BR";
  document.title = `Teste — ${label}`;
  document.body.innerHTML = html;
  const results: AxeResults = await axe.run(document, {
    runOnly: {
      type: "tag",
      values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"],
    },
    // Contraste é checado em outros testes; aqui as cores são aproximadas
    // (não usamos os tokens reais), então excluímos a regra para evitar
    // falso-positivos.
    rules: { "color-contrast": { enabled: false } },
  });
  const critical: Result[] = results.violations.filter(
    (v) => v.impact === "critical" || v.impact === "serious"
  );
  if (critical.length) {
    const detail = critical
      .map(
        (v) =>
          `[${v.impact}] ${v.id}: ${v.help}\n  ${v.nodes
            .map((n) => n.target.join(" "))
            .join("\n  ")}`
      )
      .join("\n");
    throw new Error(`Violações axe em ${label}:\n${detail}`);
  }
  return results;
}

/** Skip-link + Navbar + main wrapper que TODAS as páginas usam. */
const shellOpen = `
  <a href="#main-content" class="sr-only">Pular para o conteúdo principal</a>
  <header><nav aria-label="Principal">
    <a href="/" aria-label="Início">Bom Estudo Enem</a>
    <a href="/busca" aria-label="Buscar">🔍</a>
  </nav></header>
  <main id="main-content">
`;
const shellClose = `</main><footer><p>© 2026</p></footer>`;

describe("Acessibilidade — páginas principais (axe-core)", () => {
  it("Landing (deslogado) não viola WCAG 2.1 AA", async () => {
    const html = `
      ${shellOpen}
      <section>
        <h1>Descubra em poucos minutos o que falta para você passar no ENEM</h1>
        <p>Receba um plano de estudo personalizado.</p>
        <a href="/diagnostico" role="button">Começar diagnóstico grátis</a>
      </section>
      <section aria-labelledby="pain-h">
        <h2 id="pain-h">Você se reconhece em algum desses?</h2>
        <article><h3>Não sabe por onde começar</h3><p>Tanta matéria…</p></article>
      </section>
      ${shellClose}
    `;
    await runAxe(html, "Landing");
  });

  it("Auth (login) tem labels associados em todos os inputs", async () => {
    const html = `
      ${shellOpen}
      <section>
        <h1>Entrar</h1>
        <button type="button">Continuar com Google</button>
        <form>
          <label for="email">E-mail</label>
          <input id="email" name="email" type="email" required />
          <label for="password">Senha</label>
          <input id="password" name="password" type="password" minlength="6" required />
          <button type="submit">Entrar</button>
        </form>
      </section>
      ${shellClose}
    `;
    await runAxe(html, "Auth");
  });

  it("Diagnóstico expõe estado das opções (radiogroup)", async () => {
    const html = `
      ${shellOpen}
      <section>
        <h2>Pergunta 1 de 5</h2>
        <div role="radiogroup" aria-label="Opções da pergunta 1">
          <button type="button" role="radio" aria-checked="false">A) Opção A</button>
          <button type="button" role="radio" aria-checked="true">B) Opção B</button>
          <button type="button" role="radio" aria-checked="false">C) Opção C</button>
        </div>
        <button type="button" disabled>Voltar</button>
      </section>
      ${shellClose}
    `;
    await runAxe(html, "Diagnóstico");
  });

  it("Onboarding usa radiogroups e form labels", async () => {
    const html = `
      ${shellOpen}
      <section>
        <div role="progressbar" aria-label="Progresso da configuração" aria-valuenow="33" aria-valuemin="0" aria-valuemax="100"></div>
        <h1>Sua rotina de estudo</h1>
        <div role="radiogroup" aria-label="Dias por semana">
          <button type="button" role="radio" aria-checked="false">3</button>
          <button type="button" role="radio" aria-checked="true">5</button>
          <button type="button" role="radio" aria-checked="false">7</button>
        </div>
        <label for="goal">Curso ou objetivo</label>
        <input id="goal" type="text" />
        <label for="exam">Data do ENEM</label>
        <input id="exam" type="date" />
        <button type="button">Continuar</button>
      </section>
      ${shellClose}
    `;
    await runAxe(html, "Onboarding");
  });

  it("Dashboard (logado) tem h1 único e landmarks", async () => {
    const html = `
      ${shellOpen}
      <section>
        <h1>Olá, aluno</h1>
        <article aria-labelledby="missions-h">
          <h2 id="missions-h">Missões diárias</h2>
          <ul>
            <li><button type="button">Concluir missão</button></li>
          </ul>
        </article>
        <article aria-labelledby="streak-h">
          <h2 id="streak-h">Sequência</h2>
          <p>23 dias seguidos</p>
        </article>
      </section>
      ${shellClose}
    `;
    await runAxe(html, "Dashboard");
  });
});

describe("Acessibilidade — auditoria estática nos arquivos fonte", () => {
  // Lint-style: protege contra anti-padrões que voltam em refactors.
  const fs = require("node:fs") as typeof import("node:fs");
  const path = require("node:path") as typeof import("node:path");
  const FILES = [
    "src/routes/index.tsx",
    "src/routes/auth.tsx",
    "src/routes/diagnostico.tsx",
    "src/routes/onboarding.tsx",
    "src/routes/dashboard.tsx",
  ];

  for (const rel of FILES) {
    describe(rel, () => {
      const src = fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");

      it("contém um landmark <main id=\"main-content\">", () => {
        expect(src).toMatch(/<main id="main-content">/);
      });

      it("não usa onClick em <div>/<span> (afeta navegação por teclado)", () => {
        const bad = src.match(/<(div|span)[^>]*\bonClick=/g) ?? [];
        expect(bad, `Use <button> em vez de div/span clicáveis:\n${bad.join("\n")}`).toHaveLength(0);
      });

      it("imagens <img> têm alt explícito", () => {
        const imgs = src.match(/<img\b[^>]*>/g) ?? [];
        const semAlt = imgs.filter((t) => !/\balt=/.test(t));
        expect(semAlt, `<img> sem alt:\n${semAlt.join("\n")}`).toHaveLength(0);
      });
    });
  }

  it("RootShell publica skip-link 'Pular para o conteúdo principal'", () => {
    const src = fs.readFileSync(
      path.resolve(process.cwd(), "src/routes/__root.tsx"),
      "utf8"
    );
    expect(src).toMatch(/href="#main-content"/);
    expect(src).toMatch(/Pular para o conteúdo principal/);
  });

  it("Navbar: botão de Ferramentas tem aria-haspopup e aria-expanded", () => {
    const src = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/Navbar.tsx"),
      "utf8"
    );
    expect(src).toMatch(/aria-haspopup="menu"/);
    expect(src).toMatch(/aria-expanded=\{moreOpen\}/);
  });
});
