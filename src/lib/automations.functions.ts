// Automações de e-mail/WhatsApp do admin — antes viviam só no localStorage
// do navegador do admin e nunca disparavam. Agora a configuração é
// persistida no banco (tabela `automations`) e a execução é real:
// "Executar agora" resolve o segmento no banco, envia e-mail de verdade
// (via Gmail) e registra a execução em `automation_runs`.
//
// WhatsApp: NÃO há provedor de WhatsApp configurado no projeto — envios por
// WhatsApp são contados como `skipped_whatsapp` e nunca fingem ter saído.
// Quando um provedor for conectado, é aqui que o envio entra.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ensureAdmin } from "./role-guard.server";

export const AUTOMATION_TRIGGERS = ["abandono", "revisao", "streak", "upgrade", "motivacao"] as const;
export const AUTOMATION_CHANNELS = ["email", "whatsapp", "both"] as const;
export const AUTOMATION_SEGMENTS = [
  "Todos os alunos",
  "Free engajados (>3 dias)",
  "Free inativos (7+ dias)",
  "Premium novos (<30 dias)",
  "Premium ativos",
  "Sprint ENEM 30 dias",
  "Aniversariantes da semana",
] as const;

export type Automation = {
  id: string;
  name: string;
  trigger: string;
  channel: string;
  segment: string;
  delay: string;
  subject: string;
  body: string;
  enabled: boolean;
};

export type AutomationRun = {
  id: string;
  automationId: string;
  status: string;
  recipientsCount: number;
  sentCount: number;
  skippedWhatsapp: number;
  errorMessage: string | null;
  createdAt: string;
};

const automationInput = z.object({
  id: z.string().min(1).max(64),
  name: z.string().min(1).max(120),
  trigger: z.enum(AUTOMATION_TRIGGERS),
  channel: z.enum(AUTOMATION_CHANNELS),
  segment: z.enum(AUTOMATION_SEGMENTS),
  delay: z.string().max(120),
  subject: z.string().max(200),
  body: z.string().max(4000),
  enabled: z.boolean(),
});

async function getAdmin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

export const listAutomations = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ automations: Automation[]; runs: AutomationRun[] }> => {
    await ensureAdmin(context.userId, { resource: "admin:automations:list" });
    const supabaseAdmin = await getAdmin();
    const [{ data: autos }, { data: runs }] = await Promise.all([
      supabaseAdmin.from("automations").select("*").order("id"),
      supabaseAdmin
        .from("automation_runs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(20),
    ]);
    return {
      automations: ((autos ?? []) as Record<string, unknown>[]).map((a) => ({
        id: a.id as string,
        name: a.name as string,
        trigger: a.trigger as string,
        channel: a.channel as string,
        segment: a.segment as string,
        delay: a.delay as string,
        subject: a.subject as string,
        body: a.body as string,
        enabled: a.enabled as boolean,
      })),
      runs: ((runs ?? []) as Record<string, unknown>[]).map((r) => ({
        id: r.id as string,
        automationId: r.automation_id as string,
        status: r.status as string,
        recipientsCount: r.recipients_count as number,
        sentCount: r.sent_count as number,
        skippedWhatsapp: r.skipped_whatsapp as number,
        errorMessage: r.error_message as string | null,
        createdAt: r.created_at as string,
      })),
    };
  });

export const saveAutomation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => automationInput.parse(d))
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    await ensureAdmin(context.userId, { resource: "admin:automations:save" });
    const supabaseAdmin = await getAdmin();
    const { error } = await supabaseAdmin
      .from("automations")
      .upsert(
        {
          id: data.id,
          name: data.name,
          trigger: data.trigger,
          channel: data.channel,
          segment: data.segment,
          delay: data.delay,
          subject: data.subject,
          body: data.body,
          enabled: data.enabled,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" },
      );
    if (error) throw new Error(`Falha ao salvar automação: ${error.message}`);
    return { ok: true };
  });

export const toggleAutomation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().min(1).max(64), enabled: z.boolean() }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    await ensureAdmin(context.userId, { resource: "admin:automations:toggle" });
    const supabaseAdmin = await getAdmin();
    const { error } = await supabaseAdmin
      .from("automations")
      .update({ enabled: data.enabled, updated_at: new Date().toISOString() })
      .eq("id", data.id);
    if (error) throw new Error(`Falha ao alterar automação: ${error.message}`);
    return { ok: true };
  });

// ---------------------------------------------------------------------------
// Execução
// ---------------------------------------------------------------------------

type Recipient = {
  userId: string;
  email: string;
  name: string;
  streak: number;
  daysInactive: number;
  hoursLeft: number;
};

const MAX_RECIPIENTS_PER_RUN = 200;

async function listUserEmails(
  supabaseAdmin: Awaited<ReturnType<typeof getAdmin>>,
  userIds: string[],
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const wanted = new Set(userIds);
  let page = 1;
  // Auth Admin listUsers é paginado; 2 páginas de 1000 cobrem a base atual.
  while (page <= 2 && map.size < wanted.size) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error || !data?.users) break;
    for (const u of data.users) {
      if (wanted.has(u.id) && u.email) map.set(u.id, u.email);
    }
    if (data.users.length < 1000) break;
    page += 1;
  }
  return map;
}

export async function resolveAutomationSegment(
  supabaseAdmin: Awaited<ReturnType<typeof getAdmin>>,
  segment: string,
): Promise<{ recipients: Recipient[]; note: string | null }> {
  const now = Date.now();
  const day = 86_400_000;
  const [profilesR, progressR, subsR] = await Promise.all([
    supabaseAdmin.from("profiles").select("id, display_name, created_at").limit(1000),
    supabaseAdmin.from("user_progress").select("user_id, streak_days, last_xp_date").limit(1000),
    supabaseAdmin.from("subscriptions").select("user_id, status, created_at").limit(1000),
  ]);
  const profiles = (profilesR.data ?? []) as { id: string; display_name: string | null; created_at: string }[];
  const progress = new Map(
    ((progressR.data ?? []) as { user_id: string; streak_days: number; last_xp_date: string | null }[]).map((p) => [
      p.user_id,
      p,
    ]),
  );
  const activeSubIds = new Set(
    ((subsR.data ?? []) as { user_id: string; status: string }[])
      .filter((s) => s.status === "active" || s.status === "trialing")
      .map((s) => s.user_id),
  );
  const newPremiumIds = new Set(
    ((subsR.data ?? []) as { user_id: string; status: string; created_at: string }[])
      .filter(
        (s) =>
          (s.status === "active" || s.status === "trialing") &&
          now - new Date(s.created_at).getTime() < 30 * day,
      )
      .map((s) => s.user_id),
  );

  const daysInactive = (userId: string, createdAt: string): number => {
    const last = progress.get(userId)?.last_xp_date;
    const base = last ? new Date(last).getTime() : new Date(createdAt).getTime();
    return Math.max(0, Math.floor((now - base) / day));
  };

  let ids: string[] = [];
  let note: string | null = null;
  switch (segment) {
    case "Todos os alunos":
      ids = profiles.map((p) => p.id);
      break;
    case "Free inativos (7+ dias)":
      ids = profiles
        .filter((p) => !activeSubIds.has(p.id) && daysInactive(p.id, p.created_at) >= 7)
        .map((p) => p.id);
      break;
    case "Free engajados (>3 dias)":
      ids = profiles
        .filter((p) => {
          const pr = progress.get(p.id);
          return (
            !activeSubIds.has(p.id) &&
            pr?.last_xp_date &&
            now - new Date(pr.last_xp_date).getTime() < 3 * day &&
            (pr.streak_days ?? 0) >= 1
          );
        })
        .map((p) => p.id);
      break;
    case "Premium novos (<30 dias)":
      ids = [...newPremiumIds];
      break;
    case "Premium ativos":
      ids = [...activeSubIds];
      break;
    case "Sprint ENEM 30 dias":
      note = "Segmento 'Sprint ENEM 30 dias' não tem critério configurado (não há dado de sprint no banco) — nenhum destinatário.";
      ids = [];
      break;
    case "Aniversariantes da semana":
      note = "Segmento 'Aniversariantes da semana' não tem critério configurado (não há data de nascimento no banco) — nenhum destinatário.";
      ids = [];
      break;
    default:
      note = `Segmento desconhecido: ${segment}`;
      ids = [];
      break;
  }

  ids = [...new Set(ids)].slice(0, MAX_RECIPIENTS_PER_RUN);
  if (!ids.length) return { recipients: [], note };
  const emails = await listUserEmails(supabaseAdmin, ids);
  const byId = new Map(profiles.map((p) => [p.id, p]));
  const recipients: Recipient[] = [];
  for (const id of ids) {
    const email = emails.get(id);
    const profile = byId.get(id);
    if (!email || !profile) continue;
    const pr = progress.get(id);
    const inactive = daysInactive(id, profile.created_at);
    const lastMs = pr?.last_xp_date ? new Date(pr.last_xp_date).getTime() : new Date(profile.created_at).getTime();
    const hoursSince = Math.floor((now - lastMs) / 3_600_000);
    recipients.push({
      userId: id,
      email,
      name: profile.display_name || email.split("@")[0],
      streak: pr?.streak_days ?? 0,
      daysInactive: inactive,
      hoursLeft: Math.max(0, 24 - hoursSince),
    });
  }
  return { recipients, note };
}

function renderTemplate(tpl: string, r: Recipient): string {
  return tpl
    .replace(/\{\{nome\}\}/g, r.name)
    .replace(/\{\{streak\}\}/g, String(r.streak))
    .replace(/\{\{dias\}\}/g, String(r.daysInactive))
    .replace(/\{\{horas\}\}/g, String(r.hoursLeft))
    // Variáveis sem dado real no banco: texto neutro, sem inventar número.
    .replace(/\{\{cards\}\}/g, "novos")
    .replace(/\{\{questoes_pendentes\}\}/g, "novas")
    .replace(/\{\{meta_semanal\}\}/g, "sua meta");
}

export async function executeAutomation(
  supabaseAdmin: Awaited<ReturnType<typeof getAdmin>>,
  automation: Automation,
  runBy: string | null,
): Promise<{ recipients: number; sent: number; skippedWhatsapp: number; note: string | null }> {
  const { recipients, note } = await resolveAutomationSegment(supabaseAdmin, automation.segment);
  const sendsEmail = automation.channel === "email" || automation.channel === "both";
  // WhatsApp não tem provedor: todo destinatário de canal whatsapp/both
  // conta como ignorado no WhatsApp (o e-mail, quando houver, é enviado).
  const skippedWhatsapp = automation.channel === "email" ? 0 : recipients.length;
  let sent = 0;
  let errorMessage: string | null = null;

  if (sendsEmail && recipients.length > 0) {
    const { sendGmailEmail } = await import("@/lib/gmail.server");
    for (const r of recipients) {
      try {
        await sendGmailEmail({
          to: r.email,
          subject: renderTemplate(automation.subject, r),
          text: renderTemplate(automation.body, r),
        });
        sent += 1;
      } catch (e) {
        errorMessage = e instanceof Error ? e.message : String(e);
        break;
      }
    }
  }
  if (automation.channel === "whatsapp" && recipients.length > 0) {
    errorMessage =
      "WhatsApp sem provedor configurado: nenhum envio por WhatsApp foi feito (contado como ignorado).";
  }

  await supabaseAdmin.from("automation_runs").insert({
    automation_id: automation.id,
    run_by: runBy,
    status: errorMessage ? "failed" : "completed",
    recipients_count: recipients.length,
    sent_count: sent,
    skipped_whatsapp: skippedWhatsapp,
    error_message: errorMessage,
  });
  return { recipients: recipients.length, sent, skippedWhatsapp, note };
}

export const runAutomation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().min(1).max(64) }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId, { resource: "admin:automations:run" });
    const supabaseAdmin = await getAdmin();
    const { data: row } = await supabaseAdmin
      .from("automations")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (!row) throw new Error("Automação não encontrada.");
    const automation = row as unknown as Automation;
    if (!automation.enabled) throw new Error("Automação pausada — ative-a antes de executar.");
    const result = await executeAutomation(supabaseAdmin, automation, context.userId);
    return { ok: true as const, ...result };
  });

/** Envia um e-mail de teste da automação para o próprio admin. */
export const testAutomation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().min(1).max(64) }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: true; to: string }> => {
    await ensureAdmin(context.userId, { resource: "admin:automations:test" });
    const supabaseAdmin = await getAdmin();
    const { data: row } = await supabaseAdmin
      .from("automations")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (!row) throw new Error("Automação não encontrada.");
    const automation = row as unknown as Automation;
    const email = typeof context.claims.email === "string" ? context.claims.email : null;
    if (!email) throw new Error("Seu usuário não tem e-mail.");
    const { sendGmailEmail } = await import("@/lib/gmail.server");
    const sample: Recipient = {
      userId: context.userId,
      email,
      name: email.split("@")[0],
      streak: 12,
      daysInactive: 9,
      hoursLeft: 3,
    };
    await sendGmailEmail({
      to: email,
      subject: `[TESTE] ${renderTemplate(automation.subject, sample)}`,
      text: renderTemplate(automation.body, sample),
    });
    return { ok: true, to: email };
  });
