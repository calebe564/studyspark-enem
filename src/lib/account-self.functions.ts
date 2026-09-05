import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { type StripeEnv, createStripeClient } from "@/lib/stripe.server";

export type MyAccountState = {
  plan: string | null;
  status: string;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  hasStripeSubscription: boolean;
  canDelete: boolean;
  blockedReason: string | null;
};

async function fetchOwnSubscription(
  supabase: any,
  userId: string,
  environment: StripeEnv,
) {
  const { data, error } = await supabase
    .from("subscriptions")
    .select("plan, status, current_period_end, cancel_at_period_end, stripe_subscription_id, stripe_customer_id")
    .eq("user_id", userId)
    .eq("environment", environment)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

async function assertNotPrivileged(supabase: any, userId: string) {
  const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  const { data: isSuperAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "super_admin" });
  return Boolean(isAdmin || isSuperAdmin);
}

export const getMyAccountState = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { environment: StripeEnv }) => {
    if (data.environment !== "sandbox" && data.environment !== "live") {
      throw new Error("Invalid environment");
    }
    return data;
  })
  .handler(async ({ data, context }): Promise<MyAccountState> => {
    const { supabase, userId } = context;
    const sub = await fetchOwnSubscription(supabase, userId, data.environment);
    const privileged = await assertNotPrivileged(supabase, userId);
    return {
      plan: sub?.plan ?? null,
      status: sub?.status ?? "inactive",
      currentPeriodEnd: sub?.current_period_end ?? null,
      cancelAtPeriodEnd: Boolean(sub?.cancel_at_period_end),
      hasStripeSubscription: Boolean(sub?.stripe_subscription_id),
      canDelete: !privileged,
      blockedReason: privileged
        ? "Contas de administrador não podem ser excluídas por aqui. Fale com o suporte."
        : null,
    };
  });

export const cancelMySubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { environment: StripeEnv }) => {
    if (data.environment !== "sandbox" && data.environment !== "live") {
      throw new Error("Invalid environment");
    }
    return data;
  })
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const sub = await fetchOwnSubscription(supabase, userId, data.environment);
    if (!sub?.stripe_subscription_id) throw new Error("Nenhuma assinatura ativa encontrada");
    if (sub.cancel_at_period_end) return { ok: true, alreadyScheduled: true };

    const stripe = createStripeClient(data.environment);
    // Cancelamento ao fim do período: o usuário mantém o acesso até a data já paga.
    await stripe.subscriptions.update(sub.stripe_subscription_id, {
      cancel_at_period_end: true,
    });

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("subscriptions")
      .update({ cancel_at_period_end: true, updated_at: new Date().toISOString() })
      .eq("user_id", userId)
      .eq("environment", data.environment);

    return { ok: true, alreadyScheduled: false, currentPeriodEnd: sub.current_period_end };
  });

export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { confirmEmail: string; environment: StripeEnv }) => {
    if (typeof data.confirmEmail !== "string" || data.confirmEmail.length > 320) {
      throw new Error("Confirmação inválida");
    }
    if (data.environment !== "sandbox" && data.environment !== "live") {
      throw new Error("Invalid environment");
    }
    return data;
  })
  .handler(async ({ data, context }) => {
    const { supabase, userId, claims } = context;
    const email = typeof claims.email === "string" ? claims.email : "";
    if (!email || data.confirmEmail.trim().toLowerCase() !== email.toLowerCase()) {
      throw new Error("O e-mail digitado não confere com o da sua conta");
    }

    if (await assertNotPrivileged(supabase, userId)) {
      throw new Error("Contas de administrador não podem ser excluídas por aqui. Fale com o suporte.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Cancela a assinatura Stripe imediatamente, se houver, para não cobrar de novo.
    try {
      const sub = await fetchOwnSubscription(supabase, userId, data.environment);
      if (sub?.stripe_subscription_id && !sub.cancel_at_period_end) {
        const stripe = createStripeClient(data.environment);
        await stripe.subscriptions.cancel(sub.stripe_subscription_id);
      }
    } catch {
      // Não bloqueia a exclusão por falha no Stripe — registra e segue.
    }

    // Auditoria da autoexclusão (mesma tabela usada nas exclusões administrativas).
    let ip: string | null = null;
    let userAgent: string | null = null;
    try {
      const req = getRequest();
      ip = req?.headers.get("cf-connecting-ip") ?? req?.headers.get("x-forwarded-for") ?? null;
      userAgent = req?.headers.get("user-agent") ?? null;
    } catch { /* getRequest pode não existir fora de request */ }
    await supabaseAdmin.from("user_deletion_audit_logs").insert({
      requested_by: userId,
      requested_by_email: email,
      reason: "Exclusão solicitada pelo próprio usuário (configurações da conta)",
      criteria: "self_service",
      deleted_count: 1,
      affected_users: [{ id: userId, email }],
      ip_address: ip,
      user_agent: userAgent,
      metadata: { source: "account_settings" },
    });

    const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (error) throw new Error("Não foi possível excluir a conta. Tente novamente ou fale com o suporte.");
    return { ok: true };
  });
