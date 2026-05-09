/**
 * Teste automático: garante que após rodar `public.ensure_admin_seed()`
 * o admin principal consegue (1) autenticar e (2) ler o papel `admin`
 * em `public.user_roles`. Se este teste falhar, a área administrativa
 * está inacessível.
 *
 * Como rodar:
 *   bunx vitest run tests/admin-access.test.ts
 *
 * Variáveis necessárias (já presentes em .env / Lovable Cloud):
 *   VITE_SUPABASE_URL   ou SUPABASE_URL
 *   VITE_SUPABASE_PUBLISHABLE_KEY ou SUPABASE_PUBLISHABLE_KEY
 *   SUPABASE_SERVICE_ROLE_KEY  (necessário para invocar ensure_admin_seed via RPC)
 */
import { describe, it, expect, beforeAll } from "vitest";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL =
  process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL!;
const PUBLISHABLE_KEY =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_PUBLISHABLE_KEY!;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const ADMIN_EMAIL = "calebesouzamartins45@gmail.com";
const ADMIN_PASSWORD = "BomEstudocalebe2006";

describe("ensure_admin_seed → acesso admin garantido", () => {
  beforeAll(() => {
    if (!SUPABASE_URL || !PUBLISHABLE_KEY || !SERVICE_ROLE_KEY) {
      throw new Error(
        "Variáveis Supabase faltando (URL / PUBLISHABLE_KEY / SERVICE_ROLE_KEY).",
      );
    }
  });

  it("executa ensure_admin_seed via service role", async () => {
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error } = await admin.rpc("ensure_admin_seed");
    expect(error).toBeNull();
  });

  it("anon NÃO pode executar ensure_admin_seed (RPC bloqueada)", async () => {
    const anon = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error } = await anon.rpc("ensure_admin_seed");
    expect(error).not.toBeNull();
  });

  it("admin consegue logar com email/senha padrão", async () => {
    const client = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await client.auth.signInWithPassword({
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
    });
    expect(error).toBeNull();
    expect(data.user?.email).toBe(ADMIN_EMAIL);
    expect(data.session?.access_token).toBeTruthy();
  });

  it("admin possui role 'admin' em user_roles", async () => {
    const client = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: signIn, error: signErr } =
      await client.auth.signInWithPassword({
        email: ADMIN_EMAIL,
        password: ADMIN_PASSWORD,
      });
    expect(signErr).toBeNull();

    const { data: role, error: roleErr } = await client
      .from("user_roles")
      .select("role")
      .eq("user_id", signIn.user!.id)
      .eq("role", "admin")
      .maybeSingle();

    expect(roleErr).toBeNull();
    expect(role?.role).toBe("admin");
  });

  it("admin tem assinatura ativa", async () => {
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: ok, error } = await admin.rpc("has_active_subscription", {
      _user_id: (
        await admin.auth.admin.listUsers()
      ).data.users.find((u) => u.email === ADMIN_EMAIL)!.id,
    });
    expect(error).toBeNull();
    expect(ok).toBe(true);
  });

  it("endpoint /api/admin/ensure-seed rejeita request sem header CSRF", async () => {
    const baseUrl = process.env.PREVIEW_URL || process.env.VITE_APP_URL;
    if (!baseUrl) return; // skip se não houver URL pública configurada
    const res = await fetch(`${baseUrl}/api/admin/ensure-seed`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });
    expect(res.status).toBe(403);
    const body = await res.json();
    expect(String(body.error)).toMatch(/CSRF/i);
  });
});
