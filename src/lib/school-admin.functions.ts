// Painel do admin para o funil de Escolas Parceiras: listar solicitações e
// aprovar/rejeitar. A aprovação executa em cascata: cria a escola, vincula o
// diretor (o próprio usuário que enviou a solicitação), gera o código único
// da escola, cria o contrato (com preço travado no momento da aprovação) e
// inicia o período de trial de 30 dias — nada é fabricado, tudo sai da
// solicitação real enviada pelo diretor.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ensureAdmin } from "./role-guard.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

// Tabelas de Escolas Parceiras criadas por migração e ainda ausentes nos tipos
// gerados do banco (regeneração pendente).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabaseAdmin as any;

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sem 0/O e 1/I, evita confusão

function randomCode(len: number): string {
  let out = "";
  for (let i = 0; i < len; i++) {
    out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return out;
}

async function generateUniqueSchoolCode(): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const code = `PROV-${randomCode(6)}`;
    const { data } = await db.from("schools").select("id").eq("school_code", code).maybeSingle();
    if (!data) return code;
  }
  throw new Response("Não foi possível gerar um código de escola único.", { status: 500 });
}

async function generateUniqueContractNumber(): Promise<string> {
  const year = new Date().getFullYear();
  for (let attempt = 0; attempt < 20; attempt++) {
    const num = `CTR-${year}-${randomCode(6)}`;
    const { data } = await db
      .from("school_contracts")
      .select("id")
      .eq("contract_number", num)
      .maybeSingle();
    if (!data) return num;
  }
  throw new Response("Não foi possível gerar um número de contrato único.", { status: 500 });
}

export type SchoolRequestRow = {
  id: string;
  status: string;
  billing_cycle: string;
  student_count_declared: number;
  school_data: Record<string, string>;
  director_data: Record<string, string>;
  created_at: string;
  plan_id: string;
  plan_name: string | null;
};

export const listSchoolRequests = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        status: z
          .enum(["submitted", "under_review", "approved", "rejected", "all"])
          .default("submitted"),
      })
      .parse(d ?? {}),
  )
  .handler(async ({ context, data }): Promise<{ requests: SchoolRequestRow[] }> => {
    await ensureAdmin(context.userId, { resource: "admin:school-requests" });

    let query = db
      .from("school_requests")
      .select(
        "id, status, billing_cycle, student_count_declared, school_data, director_data, created_at, plan_id, school_plans(name)",
      )
      .order("created_at", { ascending: false })
      .limit(200);
    if (data.status !== "all") query = query.eq("status", data.status);

    const { data: rows, error } = await query;
    if (error) throw new Response(error.message, { status: 500 });

    const requests: SchoolRequestRow[] = // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (rows ?? []).map((r: any) => ({
        id: r.id,
        status: r.status,
        billing_cycle: r.billing_cycle,
        student_count_declared: r.student_count_declared,
        school_data: r.school_data as Record<string, string>,
        director_data: r.director_data as Record<string, string>,
        created_at: r.created_at,
        plan_id: r.plan_id,
        plan_name: (r.school_plans as { name: string } | null)?.name ?? null,
      }));
    return { requests };
  });

export const approveSchoolRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ requestId: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    await ensureAdmin(context.userId, { resource: "admin:school-requests" });

    const { data: request, error: reqError } = await db
      .from("school_requests")
      .select("*")
      .eq("id", data.requestId)
      .maybeSingle();
    if (reqError || !request) throw new Response("Solicitação não encontrada.", { status: 404 });
    if (request.status !== "submitted" && request.status !== "under_review") {
      throw new Response("Esta solicitação já foi analisada.", { status: 409 });
    }

    const { data: plan, error: planError } = await db
      .from("school_plans")
      .select("id, price_monthly_cents, price_annual_cents, student_limit")
      .eq("id", request.plan_id)
      .maybeSingle();
    if (planError || !plan) throw new Response("Plano não encontrado.", { status: 404 });

    const schoolData = request.school_data as Record<string, string>;
    const directorData = request.director_data as Record<string, string>;

    // Duplicidade de CNPJ checada de novo (pode ter mudado desde o envio).
    const { data: existingSchool } = await db
      .from("schools")
      .select("id")
      .eq("cnpj", schoolData.cnpj)
      .maybeSingle();
    if (existingSchool) {
      throw new Response(
        "Já existe uma escola com este CNPJ. Rejeite esta solicitação como duplicada.",
        { status: 409 },
      );
    }

    const schoolCode = await generateUniqueSchoolCode();

    const { data: school, error: schoolError } = await db
      .from("schools")
      .insert({
        school_code: schoolCode,
        cnpj: schoolData.cnpj,
        legal_name: schoolData.legalName,
        trade_name: schoolData.tradeName,
        institutional_email: schoolData.institutionalEmail,
        phone: schoolData.phone ?? null,
        address_zip: schoolData.zip ?? null,
        address_street: schoolData.street ?? null,
        address_number: schoolData.number ?? null,
        address_complement: schoolData.complement ?? null,
        address_district: schoolData.district ?? null,
        address_city: schoolData.city ?? null,
        address_state: schoolData.state ?? null,
        website: schoolData.website ?? null,
        plan_id: plan.id,
        student_limit: plan.student_limit,
        status: "trial",
      })
      .select("id")
      .single();
    if (schoolError) throw new Response(schoolError.message, { status: 500 });

    await db.from("school_directors").insert({
      school_id: school.id,
      user_id: request.requester_user_id,
      full_name: directorData.fullName,
      cpf: directorData.cpf ?? null,
      email: directorData.email,
      phone: directorData.phone ?? null,
      role_title: directorData.roleTitle ?? null,
    });

    // Concede a role escolar ao usuário (mesmo padrão usado em outras
    // concessões de role no projeto) — ignora se já existir.
    const { error: roleError } = await db
      .from("user_roles")
      .insert({ user_id: request.requester_user_id, role: "school_director" });
    if (roleError && !/duplicate/i.test(roleError.message)) {
      throw new Response(roleError.message, { status: 500 });
    }

    const priceCents =
      request.billing_cycle === "monthly" ? plan.price_monthly_cents : plan.price_annual_cents;
    const trialStart = new Date();
    const trialEnd = new Date(trialStart);
    trialEnd.setDate(trialEnd.getDate() + 30);
    const firstBilling = new Date(trialEnd);
    firstBilling.setDate(firstBilling.getDate() + 1);

    const contractNumber = await generateUniqueContractNumber();
    await db.from("school_contracts").insert({
      contract_number: contractNumber,
      school_id: school.id,
      plan_id: plan.id,
      request_id: request.id,
      billing_cycle: request.billing_cycle,
      price_cents_snapshot: priceCents ?? 0,
      student_limit_snapshot: plan.student_limit ?? request.student_count_declared,
      status: "trial",
      trial_start_date: trialStart.toISOString().slice(0, 10),
      trial_end_date: trialEnd.toISOString().slice(0, 10),
      first_billing_date: firstBilling.toISOString().slice(0, 10),
    });

    await db
      .from("school_requests")
      .update({
        status: "approved",
        reviewed_by: context.userId,
        reviewed_at: new Date().toISOString(),
        resulting_school_id: school.id,
      })
      .eq("id", request.id);

    await db.from("school_audit_logs").insert({
      school_id: school.id,
      actor_user_id: context.userId,
      action: "approved",
      details: { request_id: request.id, plan_id: plan.id },
    });

    return { schoolId: school.id, schoolCode };
  });

export const rejectSchoolRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ requestId: z.string().uuid(), reason: z.string().trim().min(2).max(500) }).parse(d),
  )
  .handler(async ({ context, data }) => {
    await ensureAdmin(context.userId, { resource: "admin:school-requests" });

    const { error } = await db
      .from("school_requests")
      .update({
        status: "rejected",
        reviewed_by: context.userId,
        reviewed_at: new Date().toISOString(),
        rejection_reason: data.reason,
      })
      .eq("id", data.requestId)
      .in("status", ["submitted", "under_review"]);
    if (error) throw new Response(error.message, { status: 500 });

    await db.from("school_audit_logs").insert({
      actor_user_id: context.userId,
      action: "rejected",
      details: { request_id: data.requestId, reason: data.reason },
    });

    return { ok: true };
  });

// ---------------------------------------------------------------------------
// Solicitações de aumento de plano (o diretor pede em /escola/financeiro).
// ---------------------------------------------------------------------------
export type PlanChangeRequestRow = {
  id: string;
  school_id: string;
  school_name: string | null;
  current_plan_name: string | null;
  requested_plan_name: string | null;
  requested_plan_id: string;
  note: string | null;
  status: string;
  created_at: string;
};

export const listPlanChangeRequests = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({ status: z.enum(["pending", "approved", "rejected", "all"]).default("pending") })
      .parse(d ?? {}),
  )
  .handler(async ({ context, data }): Promise<{ requests: PlanChangeRequestRow[] }> => {
    await ensureAdmin(context.userId, { resource: "admin:school-plan-requests" });

    let query = db
      .from("school_plan_change_requests")
      .select(
        "id, school_id, requested_plan_id, note, status, created_at, schools(trade_name), current:current_plan_id(name), requested:requested_plan_id(name)",
      )
      .order("created_at", { ascending: false })
      .limit(200);
    if (data.status !== "all") query = query.eq("status", data.status);

    const { data: rows, error } = await query;
    if (error) throw new Response(error.message, { status: 500 });

    type PlanChangeRow = {
      id: string;
      school_id: string;
      requested_plan_id: string;
      note: string | null;
      status: string;
      created_at: string;
      schools: { trade_name: string } | null;
      current: { name: string } | null;
      requested: { name: string } | null;
    };
    const requests: PlanChangeRequestRow[] = ((rows ?? []) as unknown as PlanChangeRow[]).map(
      (r) => ({
        id: r.id,
        school_id: r.school_id,
        school_name: r.schools?.trade_name ?? null,
        current_plan_name: r.current?.name ?? null,
        requested_plan_name: r.requested?.name ?? null,
        requested_plan_id: r.requested_plan_id,
        note: r.note,
        status: r.status,
        created_at: r.created_at,
      }),
    );
    return { requests };
  });

export const approvePlanChangeRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ requestId: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    await ensureAdmin(context.userId, { resource: "admin:school-plan-requests" });

    const { data: request, error: reqError } = await db
      .from("school_plan_change_requests")
      .select("*")
      .eq("id", data.requestId)
      .maybeSingle();
    if (reqError || !request) throw new Response("Solicitação não encontrada.", { status: 404 });
    if (request.status !== "pending") {
      throw new Response("Esta solicitação já foi analisada.", { status: 409 });
    }

    const { data: plan, error: planError } = await db
      .from("school_plans")
      .select("id, student_limit, price_monthly_cents, price_annual_cents")
      .eq("id", request.requested_plan_id)
      .maybeSingle();
    if (planError || !plan) throw new Response("Plano não encontrado.", { status: 404 });

    const { data: activeContract } = await db
      .from("school_contracts")
      .select("billing_cycle")
      .eq("school_id", request.school_id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const billingCycle = activeContract?.billing_cycle ?? "monthly";
    const priceCents =
      billingCycle === "monthly" ? plan.price_monthly_cents : plan.price_annual_cents;

    await db
      .from("schools")
      .update({ plan_id: plan.id, student_limit: plan.student_limit })
      .eq("id", request.school_id);

    const contractNumber = `CTR-${new Date().getFullYear()}-${randomCode(6)}`;
    const { data: newContract } = await db
      .from("school_contracts")
      .insert({
        contract_number: contractNumber,
        school_id: request.school_id,
        plan_id: plan.id,
        billing_cycle: billingCycle,
        price_cents_snapshot: priceCents ?? 0,
        student_limit_snapshot: plan.student_limit,
        status: "active",
      })
      .select("id")
      .single();

    await db
      .from("school_plan_change_requests")
      .update({
        status: "approved",
        reviewed_by: context.userId,
        reviewed_at: new Date().toISOString(),
        resulting_contract_id: newContract?.id ?? null,
      })
      .eq("id", request.id);

    await db.from("school_audit_logs").insert({
      school_id: request.school_id,
      actor_user_id: context.userId,
      action: "plan_changed",
      details: { request_id: request.id, new_plan_id: plan.id },
    });

    return { ok: true };
  });

export const rejectPlanChangeRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ requestId: z.string().uuid(), reason: z.string().trim().min(2).max(500) }).parse(d),
  )
  .handler(async ({ context, data }) => {
    await ensureAdmin(context.userId, { resource: "admin:school-plan-requests" });

    const { error } = await db
      .from("school_plan_change_requests")
      .update({
        status: "rejected",
        reviewed_by: context.userId,
        reviewed_at: new Date().toISOString(),
        rejection_reason: data.reason,
      })
      .eq("id", data.requestId)
      .eq("status", "pending");
    if (error) throw new Response(error.message, { status: 500 });

    await db.from("school_audit_logs").insert({
      actor_user_id: context.userId,
      action: "plan_change_rejected",
      details: { request_id: data.requestId, reason: data.reason },
    });

    return { ok: true };
  });

// ---------------------------------------------------------------------------
// Painel financeiro/funil comercial das Escolas Parceiras (admin).
// Tudo calculado a partir de dado real já existente - nenhum número fixo.
// ---------------------------------------------------------------------------
export type SchoolFunnelStage = {
  key: string;
  label: string;
  count: number;
};

export type SchoolFinancialOverview = {
  funnel: SchoolFunnelStage[];
  conversionTrialToPagante: number | null; // % ou null se não houver trial suficiente
  mrrCents: number; // soma dos contratos ativos (mensal) + anuais/12
  activeSchools: number;
  trialSchools: number;
  ticketMedioCents: number | null;
};

export const getSchoolFinancialOverview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SchoolFinancialOverview> => {
    await ensureAdmin(context.userId, { resource: "admin:school-financial" });

    const { data: requests } = await db.from("school_requests").select("status");
    const { data: schools } = await db.from("schools").select("id, status");
    const { data: contracts } = await db
      .from("school_contracts")
      .select("school_id, status, billing_cycle, price_cents_snapshot, created_at")
      .order("created_at", { ascending: false });

    const reqCounts = { submitted: 0, approved: 0, rejected: 0 };
    for (const r of requests ?? []) {
      if (r.status === "submitted" || r.status === "under_review") reqCounts.submitted++;
      else if (r.status === "approved") reqCounts.approved++;
      else if (r.status === "rejected") reqCounts.rejected++;
    }

    const schoolStatusCounts: Record<string, number> = {};
    for (const s of schools ?? []) {
      schoolStatusCounts[s.status] = (schoolStatusCounts[s.status] ?? 0) + 1;
    }

    const trialSchools = schoolStatusCounts["trial"] ?? 0;
    const activeSchools = schoolStatusCounts["active"] ?? 0;
    const suspendedSchools = schoolStatusCounts["suspended"] ?? 0;
    const cancelledSchools = schoolStatusCounts["cancelled"] ?? 0;

    const funnel: SchoolFunnelStage[] = [
      { key: "submitted", label: "Solicitações", count: reqCounts.submitted },
      { key: "approved", label: "Aprovadas", count: reqCounts.approved },
      { key: "trial", label: "Período gratuito", count: trialSchools },
      { key: "active", label: "Pagantes", count: activeSchools },
      { key: "suspended", label: "Suspensas", count: suspendedSchools },
      { key: "cancelled", label: "Canceladas", count: cancelledSchools },
    ];

    // Conversão trial -> pagante: só calcula se já existiu pelo menos 1 escola
    // que passou por trial (ativa ou suspensa/cancelada depois de ter sido trial).
    const everHadTrial = trialSchools + activeSchools + suspendedSchools + cancelledSchools;
    const conversionTrialToPagante =
      everHadTrial > 0 ? Math.round((activeSchools / everHadTrial) * 100) : null;

    // MRR: soma dos contratos ativos mais recentes por escola (mensal direto,
    // anual dividido por 12).
    const latestContractBySchool = new Map<string, (typeof contracts)[number]>();
    for (const c of contracts ?? []) {
      if (!latestContractBySchool.has(c.school_id)) latestContractBySchool.set(c.school_id, c);
    }
    let mrrCents = 0;
    let activeContractCount = 0;
    for (const c of latestContractBySchool.values()) {
      if (c.status !== "active") continue;
      activeContractCount++;
      mrrCents +=
        c.billing_cycle === "annual"
          ? Math.round(c.price_cents_snapshot / 12)
          : c.price_cents_snapshot;
    }
    const ticketMedioCents =
      activeContractCount > 0 ? Math.round(mrrCents / activeContractCount) : null;

    return {
      funnel,
      conversionTrialToPagante,
      mrrCents,
      activeSchools,
      trialSchools,
      ticketMedioCents,
    };
  });
