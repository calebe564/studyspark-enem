// Central de Suporte - chamados, mensagens e eventos.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { ensureSuperAdmin } from "./role-guard.server";

const RES = "admin:support";

export type SupportTicket = {
  id: string;
  user_id: string;
  subject: string;
  description: string | null;
  category: string;
  priority: "baixa" | "normal" | "alta" | "urgente";
  status: "aberto" | "pendente" | "resolvido" | "fechado";
  assigned_to: string | null;
  last_activity_at: string;
  resolved_at: string | null;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
  user_email: string | null;
  user_name: string | null;
  assignee_email: string | null;
};

async function hydrateEmails(ids: string[]) {
  const out = new Map<string, { email: string | null; name: string | null }>();
  await Promise.all(
    ids.map(async (id) => {
      try {
        const { data } = await supabaseAdmin.auth.admin.getUserById(id);
        out.set(id, {
          email: data.user?.email ?? null,
          name: (data.user?.user_metadata?.display_name as string) ?? null,
        });
      } catch {
        out.set(id, { email: null, name: null });
      }
    }),
  );
  return out;
}

/* ------------------------------ Overview ------------------------------ */

export const getSupportOverview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureSuperAdmin(context.userId, { resource: `${RES}:overview` });
    const { data, error } = await supabaseAdmin
      .from("support_tickets")
      .select("id, status, priority, created_at, resolved_at");
    if (error) throw new Response(error.message, { status: 500 });
    const rows = data ?? [];
    const now = Date.now();
    const start7 = now - 7 * 86400_000;

    const byStatus = { aberto: 0, pendente: 0, resolvido: 0, fechado: 0 } as Record<string, number>;
    const byPriority = { baixa: 0, normal: 0, alta: 0, urgente: 0 } as Record<string, number>;
    let resolvedTotalMs = 0;
    let resolvedCount = 0;
    let last7d = 0;

    for (const r of rows) {
      byStatus[r.status] = (byStatus[r.status] ?? 0) + 1;
      byPriority[r.priority] = (byPriority[r.priority] ?? 0) + 1;
      if (new Date(r.created_at).getTime() >= start7) last7d++;
      if (r.resolved_at) {
        resolvedTotalMs += new Date(r.resolved_at).getTime() - new Date(r.created_at).getTime();
        resolvedCount++;
      }
    }
    const avgResolutionHours = resolvedCount ? +(resolvedTotalMs / resolvedCount / 3_600_000).toFixed(1) : 0;

    // série últimos 14 dias
    const dayMap = new Map<string, number>();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now - i * 86400_000); d.setUTCHours(0, 0, 0, 0);
      dayMap.set(d.toISOString().slice(0, 10), 0);
    }
    for (const r of rows) {
      const k = new Date(r.created_at).toISOString().slice(0, 10);
      if (dayMap.has(k)) dayMap.set(k, (dayMap.get(k) ?? 0) + 1);
    }
    const ticketsDaily = Array.from(dayMap.entries()).map(([d, v]) => ({ d: d.slice(5), v }));

    return {
      kpis: {
        total: rows.length,
        abertos: byStatus.aberto ?? 0,
        pendentes: byStatus.pendente ?? 0,
        resolvidos: byStatus.resolvido ?? 0,
        fechados: byStatus.fechado ?? 0,
        last7d,
        avgResolutionHours,
        urgentes: byPriority.urgente ?? 0,
      },
      series: {
        ticketsDaily,
        byPriority: Object.entries(byPriority).map(([name, value]) => ({ name, value })),
      },
    };
  });

/* ------------------------------- List -------------------------------- */

export const listSupportTickets = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    status: z.string().optional(),
    priority: z.string().optional(),
    q: z.string().optional(),
  }).parse(d ?? {}))
  .handler(async ({ data, context }): Promise<SupportTicket[]> => {
    await ensureSuperAdmin(context.userId, { resource: `${RES}:list` });
    let q = supabaseAdmin
      .from("support_tickets")
      .select("*")
      .order("last_activity_at", { ascending: false })
      .limit(500);
    if (data.status) q = q.eq("status", data.status);
    if (data.priority) q = q.eq("priority", data.priority);
    if (data.q) q = q.ilike("subject", `%${data.q}%`);
    const { data: rows, error } = await q;
    if (error) throw new Response(error.message, { status: 500 });

    const ids = Array.from(new Set((rows ?? []).flatMap((r) => [r.user_id, r.assigned_to].filter(Boolean) as string[])));
    const emails = await hydrateEmails(ids);
    return (rows ?? []).map((r) => ({
      ...r,
      user_email: emails.get(r.user_id)?.email ?? null,
      user_name: emails.get(r.user_id)?.name ?? null,
      assignee_email: r.assigned_to ? emails.get(r.assigned_to)?.email ?? null : null,
    })) as SupportTicket[];
  });

/* ----------------------------- Detail ----------------------------- */

export const getSupportTicketDetail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureSuperAdmin(context.userId, { resource: `${RES}:detail` });
    const [ticketR, messagesR, eventsR] = await Promise.all([
      supabaseAdmin.from("support_tickets").select("*").eq("id", data.id).single(),
      supabaseAdmin.from("support_messages").select("*").eq("ticket_id", data.id).order("created_at"),
      supabaseAdmin.from("support_ticket_events").select("*").eq("ticket_id", data.id).order("created_at"),
    ]);
    if (ticketR.error) throw new Response(ticketR.error.message, { status: 404 });
    const t = ticketR.data;
    const ids = Array.from(new Set([
      t.user_id, t.assigned_to,
      ...(messagesR.data ?? []).map((m) => m.author_id),
      ...(eventsR.data ?? []).map((e) => e.actor_id),
    ].filter(Boolean) as string[]));
    const emails = await hydrateEmails(ids);
    return {
      ticket: {
        ...t,
        user_email: emails.get(t.user_id)?.email ?? null,
        user_name: emails.get(t.user_id)?.name ?? null,
        assignee_email: t.assigned_to ? emails.get(t.assigned_to)?.email ?? null : null,
      },
      messages: (messagesR.data ?? []).map((m) => ({
        ...m,
        author_email: m.author_id ? emails.get(m.author_id)?.email ?? null : null,
      })),
      events: (eventsR.data ?? []).map((e) => ({
        ...e,
        actor_email: e.actor_id ? emails.get(e.actor_id)?.email ?? null : null,
      })),
    };
  });

/* ----------------------------- Actions ----------------------------- */

export const replyToTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    ticket_id: z.string().uuid(),
    body: z.string().min(1).max(8000),
    visibility: z.enum(["public", "internal"]).default("public"),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureSuperAdmin(context.userId, { resource: `${RES}:reply` });
    const { error: insErr } = await supabaseAdmin.from("support_messages").insert({
      ticket_id: data.ticket_id,
      author_id: context.userId,
      author_role: "agent",
      visibility: data.visibility,
      body: data.body,
    });
    if (insErr) throw new Response(insErr.message, { status: 500 });

    const patch =
      data.visibility === "public"
        ? { status: "pendente" as const, last_activity_at: new Date().toISOString() }
        : { last_activity_at: new Date().toISOString() };
    await supabaseAdmin.from("support_tickets").update(patch).eq("id", data.ticket_id);

    await supabaseAdmin.from("support_ticket_events").insert({
      ticket_id: data.ticket_id,
      actor_id: context.userId,
      event_type: "reply",
      detail: { visibility: data.visibility },
    });
    return { ok: true };
  });

export const updateTicketStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    id: z.string().uuid(),
    status: z.enum(["aberto", "pendente", "resolvido", "fechado"]),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureSuperAdmin(context.userId, { resource: `${RES}:status` });
    const nowIso = new Date().toISOString();
    const patch =
      data.status === "resolvido" ? { status: data.status, resolved_at: nowIso, last_activity_at: nowIso } :
      data.status === "fechado"   ? { status: data.status, closed_at: nowIso, last_activity_at: nowIso } :
      { status: data.status, last_activity_at: nowIso };
    const { error } = await supabaseAdmin.from("support_tickets").update(patch).eq("id", data.id);
    if (error) throw new Response(error.message, { status: 500 });
    await supabaseAdmin.from("support_ticket_events").insert({
      ticket_id: data.id,
      actor_id: context.userId,
      event_type: "status_change",
      detail: { to: data.status },
    });
    return { ok: true };
  });

export const transferTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    id: z.string().uuid(),
    assignee_id: z.string().uuid().nullable(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureSuperAdmin(context.userId, { resource: `${RES}:transfer` });
    const { error } = await supabaseAdmin
      .from("support_tickets")
      .update({ assigned_to: data.assignee_id, last_activity_at: new Date().toISOString() })
      .eq("id", data.id);
    if (error) throw new Response(error.message, { status: 500 });
    await supabaseAdmin.from("support_ticket_events").insert({
      ticket_id: data.id,
      actor_id: context.userId,
      event_type: "transfer",
      detail: { to: data.assignee_id },
    });
    return { ok: true };
  });

/* ---------------------------- Agents list ---------------------------- */

export const listSupportAgents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureSuperAdmin(context.userId, { resource: `${RES}:agents` });
    const { data, error } = await supabaseAdmin
      .from("user_roles")
      .select("user_id")
      .in("role", ["super_admin", "admin", "moderator"]);
    if (error) throw new Response(error.message, { status: 500 });
    const ids = Array.from(new Set((data ?? []).map((r) => r.user_id)));
    const emails = await hydrateEmails(ids);
    return ids.map((id) => ({ id, email: emails.get(id)?.email ?? null, name: emails.get(id)?.name ?? null }));
  });
