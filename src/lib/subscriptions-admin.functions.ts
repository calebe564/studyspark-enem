// Acompanhamento de assinaturas para o Super Admin.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { ensureAdmin } from "./role-guard.server";

export type SubscriptionRow = {
  id: string;
  user_id: string;
  email: string | null;
  display_name: string | null;
  plan: string | null;
  status: string;
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  provider: "cakto" | "stripe" | "manual";
  created_at: string;
  updated_at: string;
};

export type SubscriptionSummary = {
  total: number;
  active: number;
  trialing: number;
  pastDue: number;
  canceled: number;
  expiringIn7Days: number;
};

const ListInput = z.object({
  search: z.string().trim().max(120).optional(),
  plan: z.string().trim().max(60).optional(),
  status: z.enum(["active", "inactive", "past_due", "canceled", "trialing", "any"]).optional(),
  expiringWithinDays: z.number().int().min(1).max(365).optional(),
  page: z.number().int().min(1).max(500).default(1),
  pageSize: z.number().int().min(10).max(100).default(25),
  sortBy: z.enum(["updated_at", "current_period_end", "created_at"]).default("updated_at"),
  sortDir: z.enum(["asc", "desc"]).default("desc"),
});

export const listSubscriptions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ListInput.parse(d ?? {}))
  .handler(async ({ context, data }) => {
    await ensureAdmin(context.userId, { resource: "admin:subscriptions:list" });

    // Busca por termo exige cruzar com perfis/e-mails; como e-mails vivem no
    // Auth, a busca textual filtra em memória após enriquecer a página atual
    // quando o termo bate com e-mail do Cakto ou nome de perfil.
    let query = supabaseAdmin
      .from("subscriptions")
      .select("id, user_id, plan, status, current_period_start, current_period_end, cancel_at_period_end, cakto_customer_email, stripe_subscription_id, created_at, updated_at", { count: "exact" });

    if (data.status && data.status !== "any") query = query.eq("status", data.status);
    if (data.plan && data.plan !== "all") {
      if (data.plan === "none") query = query.is("plan", null);
      else query = query.eq("plan", data.plan);
    }
    if (data.expiringWithinDays) {
      const until = new Date(Date.now() + data.expiringWithinDays * 86400000).toISOString();
      query = query.not("current_period_end", "is", null).lte("current_period_end", until);
    }

    query = query.order(data.sortBy, { ascending: data.sortDir === "asc" });

    const from = (data.page - 1) * data.pageSize;
    const to = from + data.pageSize - 1;
    const { data: subs, error, count } = await query.range(from, to);
    if (error) throw new Response(error.message, { status: 500 });

    const rows = subs ?? [];
    const userIds = rows.map((s) => s.user_id);

    const { data: profs } = await supabaseAdmin
      .from("profiles")
      .select("id, display_name")
      .in("id", userIds.length ? userIds : ["00000000-0000-0000-0000-000000000000"]);
    const nameById = new Map((profs ?? []).map((p) => [p.id, p.display_name]));

    // E-mails: preferir o e-mail do cliente registrado pelo webhook Cakto;
    // senão, consultar o Auth apenas para os usuários da página.
    const emails = new Map<string, string | null>();
    await Promise.all(
      rows.map(async (s) => {
        if (s.cakto_customer_email) {
          emails.set(s.user_id, s.cakto_customer_email);
          return;
        }
        const { data: u } = await supabaseAdmin.auth.admin.getUserById(s.user_id);
        emails.set(s.user_id, u.user?.email ?? null);
      }),
    );

    let result: SubscriptionRow[] = rows.map((s) => ({
      id: s.id,
      user_id: s.user_id,
      email: emails.get(s.user_id) ?? null,
      display_name: nameById.get(s.user_id) ?? null,
      plan: s.plan,
      status: s.status,
      current_period_start: s.current_period_start,
      current_period_end: s.current_period_end,
      cancel_at_period_end: s.cancel_at_period_end ?? false,
      provider: s.cakto_customer_email ? "cakto" : s.stripe_subscription_id ? "stripe" : "manual",
      created_at: s.created_at,
      updated_at: s.updated_at,
    }));

    const term = (data.search ?? "").toLowerCase().trim();
    if (term) {
      result = result.filter((r) =>
        `${r.email ?? ""} ${r.display_name ?? ""} ${r.plan ?? ""}`.toLowerCase().includes(term),
      );
    }

    // Resumo geral (independente da página atual).
    const { data: all } = await supabaseAdmin
      .from("subscriptions")
      .select("status, current_period_end");
    const now = Date.now();
    const in7 = now + 7 * 86400000;
    const summary: SubscriptionSummary = {
      total: all?.length ?? 0,
      active: 0,
      trialing: 0,
      pastDue: 0,
      canceled: 0,
      expiringIn7Days: 0,
    };
    for (const s of all ?? []) {
      if (s.status === "active") summary.active++;
      else if (s.status === "trialing") summary.trialing++;
      else if (s.status === "past_due") summary.pastDue++;
      else if (s.status === "canceled") summary.canceled++;
      if (s.current_period_end) {
        const end = new Date(s.current_period_end).getTime();
        if (end > now && end <= in7 && (s.status === "active" || s.status === "trialing" || s.status === "past_due")) {
          summary.expiringIn7Days++;
        }
      }
    }

    // Planos distintos para o filtro.
    const { data: planRows } = await supabaseAdmin
      .from("subscriptions")
      .select("plan")
      .not("plan", "is", null);
    const availablePlans = [...new Set((planRows ?? []).map((p) => p.plan as string))].sort();

    return { rows: result, total: count ?? 0, summary, availablePlans };
  });
