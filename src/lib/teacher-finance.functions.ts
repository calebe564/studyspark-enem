/**
 * Financeiro do professor: receita, saldo, saques e histórico.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireTeacherRole } from "./teacher-guard.server";


export type PayoutRow = {
  id: string;
  amount_cents: number;
  status: "requested" | "processing" | "paid" | "rejected";
  method: string | null;
  notes: string | null;
  processed_at: string | null;
  created_at: string;
};

export type FinanceOverview = {
  totalRevenueCents: number;
  monthRevenueCents: number;
  availableCents: number;
  paidOutCents: number;
  pendingPayoutCents: number;
  platformFeeCents: number;
  refundsCents: number;
  timeseries: { date: string; revenue_cents: number }[];
  sales: {
    id: string;
    created_at: string;
    net_cents: number;
    gross_cents: number;
    status: string;
    course_title: string | null;
  }[];
  payouts: PayoutRow[];
};

function dayKey(d: Date) {
  return d.toISOString().slice(0, 10);
}

export const getTeacherFinance = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<FinanceOverview> => {
    const { supabase, userId } = context;
    const since = new Date(Date.now() - 180 * 86400_000).toISOString();

    const [{ data: sales, error: sErr }, { data: payouts, error: pErr }] = await Promise.all([
      supabase
        .from("teacher_sales")
        .select("id,created_at,net_cents,gross_cents,platform_fee_cents,status,course_id")
        .eq("teacher_id", userId)
        .gte("created_at", since)
        .order("created_at", { ascending: false }),
      supabase
        .from("teacher_payouts")
        .select("*")
        .eq("teacher_id", userId)
        .order("created_at", { ascending: false }),
    ]);
    if (sErr) throw sErr;
    if (pErr) throw pErr;

    const list = sales ?? [];
    const courseIds = [...new Set(list.map((s) => s.course_id).filter(Boolean))] as string[];
    const { data: courses } = courseIds.length
      ? await supabase.from("courses").select("id,title").in("id", courseIds)
      : { data: [] as { id: string; title: string }[] };
    const titleById = new Map((courses ?? []).map((c) => [c.id as string, c.title as string]));

    const paid = list.filter((s) => s.status === "paid");
    const totalRevenueCents = paid.reduce((s, r) => s + (r.net_cents as number), 0);
    const platformFeeCents = paid.reduce((s, r) => s + ((r.platform_fee_cents as number) ?? 0), 0);
    const refundsCents = list
      .filter((s) => s.status === "refunded")
      .reduce((s, r) => s + (r.gross_cents as number), 0);

    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const monthRevenueCents = paid
      .filter((s) => new Date(s.created_at as string) >= monthStart)
      .reduce((s, r) => s + (r.net_cents as number), 0);

    const payoutRows = (payouts ?? []) as PayoutRow[];
    const paidOutCents = payoutRows.filter((p) => p.status === "paid").reduce((s, p) => s + p.amount_cents, 0);
    const pendingPayoutCents = payoutRows
      .filter((p) => p.status === "requested" || p.status === "processing")
      .reduce((s, p) => s + p.amount_cents, 0);

    const buckets = new Map<string, number>();
    for (let i = 29; i >= 0; i--) buckets.set(dayKey(new Date(Date.now() - i * 86400_000)), 0);
    for (const s of paid) {
      const k = (s.created_at as string).slice(0, 10);
      if (buckets.has(k)) buckets.set(k, (buckets.get(k) ?? 0) + (s.net_cents as number));
    }

    return {
      totalRevenueCents,
      monthRevenueCents,
      availableCents: Math.max(0, totalRevenueCents - paidOutCents - pendingPayoutCents),
      paidOutCents,
      pendingPayoutCents,
      platformFeeCents,
      refundsCents,
      timeseries: [...buckets.entries()].map(([date, revenue_cents]) => ({ date, revenue_cents })),
      sales: list.slice(0, 50).map((s) => ({
        id: s.id as string,
        created_at: s.created_at as string,
        net_cents: s.net_cents as number,
        gross_cents: s.gross_cents as number,
        status: s.status as string,
        course_title: s.course_id ? (titleById.get(s.course_id as string) ?? null) : null,
      })),
      payouts: payoutRows,
    };
  });

export const requestPayout = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: { amount_cents: number; method?: string; notes?: string }) =>
    z
      .object({
        amount_cents: z.number().int().min(1000).max(100_000_000),
        method: z.string().trim().max(60).optional(),
        notes: z.string().trim().max(500).optional(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    const { supabase, userId } = context;

    // Recalcula o saldo disponível no servidor: nunca confiar no valor
    // enviado pelo cliente. Saldo = receita líquida paga - saques pagos
    // - saques pendentes/em processamento.
    const [{ data: sales, error: sErr }, { data: payouts, error: pErr }] = await Promise.all([
      supabase.from("teacher_sales").select("net_cents,status").eq("teacher_id", userId),
      supabase.from("teacher_payouts").select("amount_cents,status").eq("teacher_id", userId),
    ]);
    if (sErr) throw sErr;
    if (pErr) throw pErr;

    const totalRevenueCents = (sales ?? [])
      .filter((s) => s.status === "paid")
      .reduce((sum, s) => sum + ((s.net_cents as number) ?? 0), 0);
    const rows = (payouts ?? []) as { amount_cents: number; status: string }[];
    const paidOutCents = rows.filter((p) => p.status === "paid").reduce((s, p) => s + p.amount_cents, 0);
    const pendingPayoutCents = rows
      .filter((p) => p.status === "requested" || p.status === "processing")
      .reduce((s, p) => s + p.amount_cents, 0);
    const availableCents = Math.max(0, totalRevenueCents - paidOutCents - pendingPayoutCents);

    if (data.amount_cents > availableCents) {
      throw new Response("Valor solicitado maior que o saldo disponível.", { status: 400 });
    }

    const { error } = await supabase.from("teacher_payouts").insert({
      teacher_id: userId,
      amount_cents: data.amount_cents,
      method: data.method ?? "pix",
      notes: data.notes ?? null,
    });
    if (error) throw error;
    return { ok: true };
  });

