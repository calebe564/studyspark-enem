
# Plano de Refino Visual PROVAZ Pro — 3 Ondas

Escopo estritamente cosmético. Nenhuma lógica de negócio, rota, query ou permissão é alterada. Apenas tokens de design, classes utilitárias, composição visual de componentes e ajustes de layout.

---

## Princípios que atravessam as 3 ondas

- **Uma marca, uma paleta.** PROVAZ dominante em azul/violeta; laranja Zuri reservada para momentos afetivos (mascote, celebrações, empty states), nunca como cor de UI utilitária.
- **Neutros premium.** Substituir cinzas puros por escala warm/cool coerente com off-white no claro e grafite estruturado no escuro.
- **Sistema antes de tela.** Nenhum ajuste "pontual" numa rota antes do token/componente correspondente estar consolidado.
- **AA como piso, não teto.** Todo par texto/fundo revisado deve passar 4.5:1 (corpo) e 3:1 (large).

---

## Onda 1 — Fundações: Tipografia, Paleta, Espaçamento

Objetivo: consertar a base sistêmica. Depois desta onda, a plataforma já parece mais cara mesmo sem tocar em componentes.

**1.1 Escala tipográfica**
- Definir escala única (12 / 13 / 14 / 16 / 18 / 20 / 24 / 30 / 36 / 48) em `src/styles.css` como variáveis `--fs-*`.
- H1 sobe para 30–36px; H2 24; H3 20; body 14–16; caption 12–13.
- Ativar `font-feature-settings: "tnum"` em números de KPI, tabelas financeiras e cronômetros.
- Line-height: 1.5 em corpo longo, 1.2 em títulos.

**1.2 Paleta neutra e de marca**
- Introduzir tokens neutros: `--surface`, `--surface-muted`, `--surface-elevated`, `--surface-sunken`, `--border`, `--border-strong` — no claro derivados de off-white (#FAFAF7 base), no escuro de grafite frio (#0E1116 base).
- Reduzir uso de gradientes: apenas 1 gradiente "signature" PROVAZ, usado no máximo em 1 elemento por tela.
- Retirar laranja Zuri de botões utilitários; mantê-la apenas em: mascote, badges de conquista, celebrações e ilustrações de empty state.
- Definir escala de data-viz separada da paleta de marca (6 tons categóricos + 1 sequencial).

**1.3 Espaçamento e raio**
- Escala única (4 / 8 / 12 / 16 / 20 / 24 / 32 / 40 / 56 / 72).
- Raio único: `--radius-sm` 8, `--radius-md` 12, `--radius-lg` 16. Fim da mistura 8/12/16 aleatória.
- Padding padrão de card: 20px (compacto) ou 24px (padrão). Gaps entre KPIs: 20–24px.

**1.4 Contraste e foco**
- Auditar `text-muted-foreground` e trocar por token com contraste AA.
- Focus ring padronizado (`--ring`) visível em todos os elementos interativos.
- Placeholders com contraste mínimo 3:1.

Entregável: `src/styles.css` reestruturado, sem tocar em componentes ainda. Uma passada visual regressiva rápida por Dashboard, Aula, Configurações apenas para validar que nada quebrou.

---

## Onda 2 — Componentes Core

Objetivo: unificar os elementos que se repetem em toda a plataforma, para que qualquer rota herde qualidade automaticamente.

**2.1 Layout shell**
- **Sidebar:** reduzir densidade, agrupar itens por seção com label discreto em caps (Conteúdo / Alunos / Financeiro / Sistema), item ativo com barra vertical fina + peso tipográfico, logo em tamanho contido, ícones unificados no estilo outline (Lucide stroke 1.5).
- **Topbar:** hierarquia clara — busca global à esquerda com affordance real (⌘K visível), notificações e avatar minimalistas à direita, remover breadcrumb inline duplicado, blur/elevação suave só quando há scroll.

**2.2 Cards**
- Um único componente `Card` com variantes: `plain`, `elevated`, `interactive`, `kpi`, `stat`, `data-viz`.
- Consolidar `SaCard`, `SaKpi` e cards ad-hoc em Marketplace/Analytics/Certificados sob o mesmo primitivo.
- Cabeçalho de card com padrão fixo: título + subtítulo opcional + ação à direita.
- KPI-card: número em tabular-nums, delta com ícone + cor + label ("vs. últimos 30 dias"), sem gradiente decorativo.

**2.3 Tabelas**
- Um único `DataTable` como fonte de verdade (substituindo `SaTable` + tabelas shadcn puras + custom).
- Linha zebra opcional, header sticky, densidade compacta/confortável, colunas numéricas alinhadas à direita com tabular-nums.
- Toolbar padrão de filtro (busca + chips de status + ação primária) reaproveitada em todas as listagens.

**2.4 Botões e CTAs**
- Variantes: `primary`, `secondary`, `ghost`, `destructive`, `link`. Fim de botões primários com cores divergentes por módulo.
- Tamanhos: sm (32) / md (36) / lg (44). Sempre respeitando 44px mínimo em mobile.
- Estados hover/focus/active com micro-transição unificada (150ms, ease-out).

**2.5 Badges, chips, status**
- Escala semântica: `neutral`, `info`, `success`, `warning`, `danger`. Cada uma com par fundo+texto pré-validado em contraste.
- Badge de status sempre acompanha ícone (não depende só de cor).

**2.6 Formulários**
- Input, textarea, select, combobox com mesma altura, mesmo raio, mesmo focus.
- Labels acima do campo, hint abaixo, erro com ícone.
- Preview de upload (avatar, capa, PDF) padronizado.

**2.7 Estados vazios e loading**
- `EmptyState` com ilustração (Zuri opcional), título, descrição curta, CTA.
- Skeletons alinhados à altura real do conteúdo, não spinners genéricos.
- Toasts com hierarquia visual clara (sucesso/erro/info).

**2.8 Diálogos**
- Modal padrão (largura 480/640/800), header + body + footer com mesma disposição de botões (cancelar à esquerda ghost, primário à direita).
- Diálogos destrutivos com reforço visual (borda superior danger, ícone).

Entregável: biblioteca visual coesa. Uma tela renderizada agora deve parecer "do mesmo produto" que qualquer outra.

---

## Onda 3 — Módulos-chave

Objetivo: aplicar tokens (Onda 1) + componentes (Onda 2) nas telas de maior tráfego e impacto de conversão. Ordem por prioridade.

**3.1 Dashboard Executivo (impacto: percepção de qualidade)**
- KPI-herói dominante (revenue ou alunos ativos) em primeira dobra, seguido por strip de KPIs secundários.
- Gráficos com paleta de data-viz dedicada.
- Whitespace generoso entre seções.

**3.2 Página das Aulas (impacto: retenção do aluno)**
- Player como elemento dominante, sidebar da jornada com progresso claro por módulo.
- CTA "próxima aula" tratado como ação primária persistente.
- Materiais/transcrição/comentários organizados em abas ou drawer.

**3.3 Plano de Estudos (impacto: engajamento)**
- Timeline visual em vez de tabela.
- Estados "hoje / atrasado / futuro" com tipografia e cor combinadas, nunca cor sozinha.
- Progresso agregado (semana/mês) com barra e número claros.

**3.4 Simulados (impacto: percepção de rigor acadêmico)**
- Card de simulado com preview real: nº questões, matérias predominantes (mini-donut), tempo estimado.
- Cronômetro do aluno tratado como elemento premium (tipografia grande tabular, respiração).
- Editor de montagem simplificado visualmente (toolbar limpa, drag handles discretos).

**3.5 Banco de Questões (impacto: produtividade do professor)**
- Cards de questão com hierarquia clara: enunciado como protagonista, metadados como suporte.
- LaTeX na mesma família tipográfica base.
- Filtros como facetas laterais discretas, não formulário.

**3.6 IA (impacto: diferenciação percebida)**
- Interface saindo do formato "chat genérico": ferramentas do professor como cards de saída (Questão, Plano de Aula, Simplificação) com preview do output.
- Presença sutil do Zuri no fluxo (avatar/loading).
- Streaming visual da resposta em vez de spinner.

**3.7 Perfil e Configurações (impacto: confiança)**
- Perfil: hero visual (capa + avatar) como topo, formulário em grupos claros, preview público lateral.
- Configurações: abas verticais em desktop, agrupamento de notificações por categoria, campos financeiros com tratamento visual de "sensível" (ícone cadeado, borda reforçada, hint de segurança).

**3.8 Pricing / Upgrade (impacto: conversão direta)**
- Plano recomendado destacado visualmente (elevação, badge, cor de marca).
- Comparativo de features com hierarquia tipográfica clara.
- Prova social visual (números agregados, depoimentos curtos).
- CTA de upgrade sempre com o mesmo tratamento em toda a plataforma.

---

## Ordem de execução sugerida

```text
Onda 1  → 1.1 tipografia → 1.2 paleta → 1.3 espaçamento → 1.4 contraste
Onda 2  → 2.1 shell → 2.2 cards → 2.3 tabelas → 2.4 botões → 2.5–2.8 restante
Onda 3  → 3.1 dashboard → 3.2 aulas → 3.3 plano → 3.4 simulados
        → 3.5 banco → 3.6 IA → 3.7 perfil/config → 3.8 pricing
```

Cada item pode ser entregue de forma independente e revisado antes do próximo, sem risco funcional — todas as mudanças vivem em CSS, className e composição de JSX.

---

## Notas técnicas (para referência interna, não afetam funcionalidade)

- Tokens vivem em `src/styles.css` e nos temas específicos (`super-admin.css` etc.).
- Nenhum server function, migração, RLS ou permissão é tocada.
- Rotas, loaders, queries e mutations permanecem idênticos.
- Testes existentes (`tests/protected-route.test.tsx`, `tests/roles-redirect.test.ts`) continuam válidos.
- Brand guard script (`prebuild`) continua garantindo ausência de resquícios da marca antiga.

---

Se aprovado, começo pela **Onda 1.1 (escala tipográfica)** e sigo em sequência, pausando ao final de cada onda para revisão antes de avançar.
