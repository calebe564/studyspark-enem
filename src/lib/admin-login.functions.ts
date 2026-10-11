/**
 * Login administrativo com bloqueio de força bruta aplicado NO SERVIDOR.
 *
 * A senha é verificada dentro do server fn, e cada tentativa (sucesso ou
 * falha) é registrada em `admin_access_logs` com o service role. O bloqueio
 * conta as falhas por e-mail e por IP nos últimos minutos — limpar o
 * localStorage ou abrir uma aba anônima não reseta nada.
 */
import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const ADMIN_ROLES = ["admin", "super_admin", "ceo"];

const LoginInput = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(1).max(200),
});

export type AdminLoginResult =
  | { ok: true; access_token: string; refresh_token: string }
  | { ok: false; error: string; locked?: boolean; retryAfterSec?: number };

function clientIp(): string | null {
  const raw =
    getRequestHeader("cf-connecting-ip") ??
    getRequestHeader("x-forwarded-for") ??
    getRequestHeader("x-real-ip") ??
    null;
  return raw ? String(raw).split(",")[0]!.trim().slice(0, 64) : null;
}

export const adminPasswordLogin = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => LoginInput.parse(input))
  .handler(async ({ data }): Promise<AdminLoginResult> => {
    const { createClient } = await import("@supabase/supabase-js");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const ip = clientIp();
    const userAgent = getRequestHeader("user-agent") ?? null;
    const since = new Date(Date.now() - WINDOW_MS).toISOString();

    const log = async (action: string, status: "success" | "fail", metadata: Record<string, unknown> = {}, userId?: string) => {
      try {
        await supabaseAdmin.from("admin_access_logs").insert({
          user_id: userId ?? null,
          email: data.email,
          action,
          status,
          ip_address: ip,
          user_agent: userAgent,
          metadata: metadata as never,
        });
      } catch {
        /* logging nunca deve derrubar o login */
      }
    };

    // 1. Contagem server-side de falhas recentes (e-mail + IP).
    const countFails = async (column: "email" | "ip_address", value: string) => {
      const { count, error } = await supabaseAdmin
        .from("admin_access_logs")
        .select("id", { count: "exact", head: true })
        .eq("action", "admin_login_failed")
        .eq(column, value)
        .gte("created_at", since);
      if (error) {
        console.error("[admin-login] rate-limit check failed", error);
        throw new Response("Não foi possível validar o limite de tentativas.", { status: 503 });
      }
      return count ?? 0;
    };

    const failsByEmail = await countFails("email", data.email);
    const failsByIp = ip ? await countFails("ip_address", ip) : 0;

    if (Math.max(failsByEmail, failsByIp) >= MAX_ATTEMPTS) {
      await log("admin_login_blocked", "fail", { reason: "rate_limited" });
      return {
        ok: false,
        locked: true,
        retryAfterSec: Math.ceil(WINDOW_MS / 1000),
        error: "Muitas tentativas. Tente novamente mais tarde.",
      };
    }

    // 2. Verificação da senha no servidor.
    const supabase = createClient(
      process.env["SUPABASE_URL"]!,
      process.env["SUPABASE_PUBLISHABLE_KEY"]!,
      { auth: { storage: undefined, persistSession: false, autoRefreshToken: false } },
    );

    const { data: signIn, error } = await supabase.auth.signInWithPassword({
      email: data.email,
      password: data.password,
    });

    if (error || !signIn.session || !signIn.user) {
      await log("admin_login_failed", "fail", { attempts: Math.max(failsByEmail, failsByIp) + 1 });
      return { ok: false, error: "Credenciais inválidas." };
    }

    // 3. Papel administrativo obrigatório.
    const { data: roles } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", signIn.user.id);
    const hasAdmin = (roles ?? []).some((r) => ADMIN_ROLES.includes(String(r.role)));

    if (!hasAdmin) {
      await log("admin_login_denied", "fail", {}, signIn.user.id);
      return { ok: false, error: "Esta conta não possui permissão administrativa." };
    }

    await log("admin_login_success", "success", {}, signIn.user.id);
    return {
      ok: true,
      access_token: signIn.session.access_token,
      refresh_token: signIn.session.refresh_token,
    };
  });
