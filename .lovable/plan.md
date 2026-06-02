## Conexão Professor ↔ Aluno — entrega faseada

Você pediu "tudo, mas um de cada vez". Vou entregar em **5 etapas**, cada uma testável de forma independente. Esta primeira mensagem implementa só a Etapa 1; nas próximas avançamos quando você der OK.

---

### Etapa 1 — Turmas + Entrada (AGORA)
- Tabelas: `classes` (turma), `class_members` (matrículas), `class_invites` (códigos/links).
- Geração de **código de 6 caracteres** + link `/turma/{código}`.
- **Vínculo plano → turma**: cada turma pode ter `plan_slug` (ex: `medicina`). Webhook do Stripe matricula automaticamente o aluno na turma correspondente ao plano comprado.
- Telas:
  - `/dashboard-professor/turmas` — criar turma, ver código, alunos matriculados.
  - `/turmas` (aluno) — turmas em que está + caixa "Entrar com código".
  - `/turma/{código}` — tela de confirmação para entrar.
- RLS: aluno só vê turmas em que está; professor só vê turmas que criou; admin vê tudo.

### Etapa 2 — Dashboard da Turma (professor + aluno)
- Visão do professor: lista de alunos, XP, último acesso, progresso em simulados.
- Visão do aluno: feed da turma, eventos próximos, simulados pendentes.
- Liberação de conteúdo: professor marca aulas/simulados como "disponível para a turma".

### Etapa 3 — Chat da Turma (realtime)
- Tabela `class_messages` + Supabase Realtime.
- Anti-spam: rate-limit por usuário, moderação básica (professor pode apagar/silenciar).

### Etapa 4 — Calendário + Simulados atribuídos
- Tabela `class_events` (aulas ao vivo, prazos, lives).
- Tabela `class_assignments` (simulado X até data Y) com tracking de submissão.

### Etapa 5 — Rankings + IA Híbrida
- Ranking **por turma** e **global Brasil** (tabela materializada, atualizada por job).
- IA de risco híbrida:
  - **Heurística** (server fn): queda XP 7d, ausência >5d, acerto <40% → flag.
  - **Lovable AI (Gemini Flash)**: gera explicação/recomendação só para alunos flagados, sob demanda do professor.

---

### Detalhes técnicos da Etapa 1

**Schema (`classes`, `class_members`, `class_invites`)** com RLS via `has_role` + função `is_class_teacher(uuid, uuid)`. Código gerado por `gen_random_bytes` + base32 (sem caracteres ambíguos), único.

**Server functions** (`src/lib/classes.functions.ts`):
- `createClass`, `listMyClasses` (professor), `listEnrolledClasses` (aluno),
- `getClassByCode`, `joinClassByCode`,
- `regenerateInviteCode`, `setClassPlanSlug` (vincula plano → turma).

**Webhook Stripe**: estender `src/routes/api/public/payments/webhook.ts` para, ao receber `customer.subscription.created`, ler `metadata.plan_slug` e chamar `auto_enroll_user_in_plan_classes(user_id, plan_slug)`.

**Rotas novas**: `/dashboard-professor/turmas`, `/dashboard-professor/turmas/$id`, `/turmas`, `/turma/$code`.

Confirme para eu executar a Etapa 1.