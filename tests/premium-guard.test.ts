/**
 * Garante que o premium guard:
 *  - Bloqueia (HTTP 402 via thrown Response) usuários autenticados SEM assinatura
 *    ao acessar conteúdo premium (lesson + simulado).
 *  - Libera usuários COM assinatura ativa.
 *  - Persiste corretamente um log em `premium_access_logs` em ambos os casos
 *    (`denied` / `allowed`) com o `resource` e `user_id` esperados.
 *  - Garante que o middleware de auth rejeita requisições sem header Authorization
 *    com HTTP 401 (teste unitário do `requireSupabaseAuth`).
 *
 * Rodar: bunx vitest run tests/premium-guard.test.ts
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createClient } from "@supabase/supabase-js";

// Garante variáveis usadas pelos módulos *.server.ts (eles leem process.env.SUPABASE_*).
process.env.SUPABASE_URL ||= process.env.VITE_SUPABASE_URL || "";
process.env.SUPABASE_PUBLISHABLE_KEY ||=
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY || "";

const SUPABASE_URL = process.env.SUPABASE_URL!;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

// Teste de integração: exige Supabase ao vivo. Sem as credenciais no env,
// a suíte é pulada em vez de falhar na criação do client.
const hasLiveDb = Boolean(SUPABASE_URL && SERVICE_ROLE_KEY);

const admin = hasLiveDb
  ? createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  : (null as unknown as ReturnType<typeof createClient>);

const TEST_EMAIL = `premium-guard-${Date.now()}@test.norta.local`;
const TEST_PASSWORD = "TempPass!2026#guard";
let testUserId = "";

async function readLogs(userId: string, resource: string) {
  return admin
    .from("premium_access_logs")
    .select("outcome, reason, is_admin, has_active_subscription, resource, user_id")
    .eq("user_id", userId)
    .eq("resource", resource)
    .order("created_at", { ascending: false });
}

describe.skipIf(!hasLiveDb)("premium-guard.server :: ensurePremium", () => {
  beforeAll(async () => {
    if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
      throw new Error("Faltam SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY no env.");
    }

    const { data, error } = await admin.auth.admin.createUser({
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
      email_confirm: true,
    });
    if (error || !data.user) throw error ?? new Error("create user falhou");
    testUserId = data.user.id;

    // Garantir que NÃO tem assinatura ativa.
    await admin
      .from("subscriptions")
      .upsert(
        { user_id: testUserId, status: "inactive" },
        { onConflict: "user_id" },
      );
  }, 30_000);

  afterAll(async () => {
    if (testUserId) {
      await admin.from("premium_access_logs").delete().eq("user_id", testUserId);
      await admin.from("subscriptions").delete().eq("user_id", testUserId);
      await admin.from("user_roles").delete().eq("user_id", testUserId);
      await admin.auth.admin.deleteUser(testUserId);
    }
  }, 30_000);

  it("bloqueia usuário sem assinatura com Response 402 (lesson)", async () => {
    const { ensurePremium } = await import("@/lib/premium-guard.server");
    const resource = "lesson:test-1";
    let thrown: unknown;
    try {
      await ensurePremium(testUserId, { resource });
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(Response);
    expect((thrown as Response).status).toBe(402);

    // Pequena espera para garantir persistência do log.
    await new Promise((r) => setTimeout(r, 300));
    const { data: logs, error } = await readLogs(testUserId, resource);
    expect(error).toBeNull();
    expect(logs?.length ?? 0).toBeGreaterThan(0);
    expect(logs![0].outcome).toBe("denied");
    expect(logs![0].reason).toBe("no_active_subscription");
    expect(logs![0].is_admin).toBe(false);
    expect(logs![0].has_active_subscription).toBe(false);
  }, 20_000);

  it("bloqueia usuário sem assinatura com Response 402 (simulado:grade)", async () => {
    const { ensurePremium } = await import("@/lib/premium-guard.server");
    const resource = "simulado:grade";
    let thrown: unknown;
    try {
      await ensurePremium(testUserId, { resource });
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(Response);
    expect((thrown as Response).status).toBe(402);

    await new Promise((r) => setTimeout(r, 300));
    const { data: logs } = await readLogs(testUserId, resource);
    expect(logs?.[0]?.outcome).toBe("denied");
  }, 20_000);

  it("libera usuário com assinatura ativa e grava log 'allowed'", async () => {
    const { ensurePremium } = await import("@/lib/premium-guard.server");

    // Ativa assinatura.
    const future = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    await admin
      .from("subscriptions")
      .upsert(
        {
          user_id: testUserId,
          status: "active",
          plan: "monthly",
          current_period_end: future,
        },
        { onConflict: "user_id" },
      );

    const resource = "lesson:test-2";
    const result = await ensurePremium(testUserId, { resource });
    expect(result.hasActiveSubscription).toBe(true);
    expect(result.isAdmin).toBe(false);

    await new Promise((r) => setTimeout(r, 300));
    const { data: logs } = await readLogs(testUserId, resource);
    expect(logs?.[0]?.outcome).toBe("allowed");
    expect(logs?.[0]?.reason).toBe("active_subscription");
  }, 20_000);
});

import { vi } from "vitest";

describe("requireSupabaseAuth middleware", () => {
  it("rejeita requisição sem header Authorization com Response 401", async () => {
    vi.resetModules();
    vi.doMock("@tanstack/react-start/server", () => ({
      getRequest: () =>
        new Request("http://localhost/_serverFn/test", { method: "POST" }),
    }));

    const { requireSupabaseAuth } = await import(
      "@/integrations/supabase/auth-middleware"
    );

    const mw = requireSupabaseAuth as unknown as {
      options?: { server?: (ctx: unknown) => Promise<unknown> };
    };
    const runner =
      mw.options?.server ??
      // @ts-expect-error campo interno alternativo
      (requireSupabaseAuth as { _options?: { server?: Function } })._options
        ?.server;

    if (typeof runner !== "function") {
      console.warn("[skip] runner interno do middleware não exposto");
      return;
    }

    let thrown: unknown;
    try {
      await (runner as (ctx: unknown) => Promise<unknown>)({
        next: async () => ({}),
      });
    } catch (e) {
      thrown = e;
    }
    vi.doUnmock("@tanstack/react-start/server");

    expect(thrown).toBeInstanceOf(Response);
    expect((thrown as Response).status).toBe(401);
  });
});
