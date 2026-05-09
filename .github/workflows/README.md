# CI: Admin access guard

Workflow `admin-access.yml` roda `bun run test:admin` (ou seja,
`vitest run tests/admin-access.test.ts`) para garantir que, após qualquer
migration, o admin principal continua conseguindo:

1. Executar `ensure_admin_seed` via service role
2. Logar com email/senha
3. Ter o papel `admin` em `user_roles`
4. Ter assinatura ativa

## Quando roda

- Em PRs e pushes para `main` que tocam `supabase/migrations/**`,
  `tests/admin-access.test.ts` ou `src/integrations/supabase/**`
- Diariamente às 06:00 UTC (cron de regressão)
- Manualmente via "Run workflow"

## Secrets obrigatórios no GitHub

Vá em **Settings → Secrets and variables → Actions → New repository secret**
e adicione os 3 secrets abaixo (mesmos valores que estão em Lovable Cloud):

| Nome | Onde encontrar |
| --- | --- |
| `SUPABASE_URL` | Lovable Cloud → URL do projeto (ex.: `https://buyuzpqudfhhvyqgdbge.supabase.co`) |
| `SUPABASE_PUBLISHABLE_KEY` | Lovable Cloud → Publishable / anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Lovable Cloud → Service role key (⚠️ secreta) |

> O service role bypassa RLS — mantenha-o **apenas** como secret do GitHub
> Actions, nunca em código.

## Rodar localmente

```bash
bun run test:admin
```

Os mesmos secrets precisam estar disponíveis como variáveis de ambiente
(são lidos automaticamente do `.env` do Lovable Cloud no sandbox).
