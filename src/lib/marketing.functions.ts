// Central de Marketing - cupons, campanhas, landings, leads, mensagens.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { ensureSuperAdmin } from "./role-guard.server";

const RES = "admin:marketing";

/* ------------------------------ Overview ------------------------------ */

export type MarketingOverview = {
  generatedAt: string;
  kpis: {
    leads: number;
    leadsNew: number;
    conversions: number;
    conversionRatePct: number;
    revenueCents: number;
    activeCampaigns: number;
    sent: number;
    opened: number;
    clicked: number;
    openRatePct: number;
    clickRatePct: number;
    couponsActive: number;
    landingsPublished: number;
  };
  series: {
    leadsDaily: Array<{ d: string; v: number }>;
    revenueByCampaign: Array<{ name: string; v: number }>;
    funnel: Array<{ stage: string; v: number }>;
    channelMix: Array<{ name: string; value: number }>;
  };
  topCampaigns: Array<{
    id: string; name: string; channel: string; status: string;
    sent: number; opened: number; clicked: number; converted: number;
    leads: number; revenue: number; openRate: number; clickRate: number;
  }>;
};

export const getMarketingOverview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MarketingOverview> => {
    await ensureSuperAdmin(context.userId, { resource: `${RES}:overview` });

    const now = new Date();
    const start30 = new Date(now); start30.setUTCDate(start30.getUTCDate() - 30);

    const [campR, leadsR, coupR, landR] = await Promise.all([
      supabaseAdmin.from("marketing_campaigns").select("*"),
      supabaseAdmin.from("marketing_leads").select("id, status, value_cents, campaign_id, created_at"),
      supabaseAdmin.from("marketing_coupons").select("id, is_active"),
      supabaseAdmin.from("marketing_landing_pages").select("id, status"),
    ]);

    const camps = campR.data ?? [];
    const leads = leadsR.data ?? [];
    const coupons = coupR.data ?? [];
    const landings = landR.data ?? [];

    const sent = camps.reduce((a, c) => a + (c.sent_count ?? 0), 0);
    const opened = camps.reduce((a, c) => a + (c.opened_count ?? 0), 0);
    const clicked = camps.reduce((a, c) => a + (c.clicked_count ?? 0), 0);
    const converted = camps.reduce((a, c) => a + (c.converted_count ?? 0), 0);
    const revenueCents = camps.reduce((a, c) => a + Number(c.revenue_cents ?? 0), 0);
    const leadsTotal = leads.length;
    const leadsNew = leads.filter((l) => new Date(l.created_at) >= start30).length;
    const convertedLeads = leads.filter((l) => l.status === "convertido").length;

    // séries
    const dayMap = new Map<string, number>();
    for (let i = 0; i < 30; i++) {
      const d = new Date(now); d.setUTCDate(d.getUTCDate() - i); d.setUTCHours(0, 0, 0, 0);
      dayMap.set(d.toISOString().slice(0, 10), 0);
    }
    for (const l of leads) {
      const k = new Date(l.created_at).toISOString().slice(0, 10);
      if (dayMap.has(k)) dayMap.set(k, (dayMap.get(k) ?? 0) + 1);
    }
    const leadsDaily = Array.from(dayMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([d, v]) => ({ d: d.slice(5), v }));

    const revenueByCampaign = camps
      .filter((c) => Number(c.revenue_cents ?? 0) > 0)
      .slice(0, 8)
      .map((c) => ({ name: c.name, v: Number(c.revenue_cents ?? 0) / 100 }));

    const funnel = [
      { stage: "Enviados", v: sent },
      { stage: "Abertos", v: opened },
      { stage: "Cliques", v: clicked },
      { stage: "Leads", v: leadsTotal },
      { stage: "Conversões", v: converted },
    ];

    const chMap = new Map<string, number>();
    for (const c of camps) chMap.set(c.channel, (chMap.get(c.channel) ?? 0) + 1);
    const channelMix = Array.from(chMap.entries()).map(([name, value]) => ({ name, value }));

    const topCampaigns = camps
      .slice()
      .sort((a, b) => Number(b.revenue_cents ?? 0) - Number(a.revenue_cents ?? 0))
      .slice(0, 8)
      .map((c) => {
        const s = c.sent_count ?? 0;
        const o = c.opened_count ?? 0;
        const cl = c.clicked_count ?? 0;
        return {
          id: c.id, name: c.name, channel: c.channel, status: c.status,
          sent: s, opened: o, clicked: cl, converted: c.converted_count ?? 0,
          leads: c.leads_count ?? 0,
          revenue: Number(c.revenue_cents ?? 0) / 100,
          openRate: s ? +(o / s * 100).toFixed(1) : 0,
          clickRate: s ? +(cl / s * 100).toFixed(1) : 0,
        };
      });

    return {
      generatedAt: new Date().toISOString(),
      kpis: {
        leads: leadsTotal,
        leadsNew,
        conversions: convertedLeads,
        conversionRatePct: leadsTotal ? +(convertedLeads / leadsTotal * 100).toFixed(1) : 0,
        revenueCents,
        activeCampaigns: camps.filter((c) => c.status === "ativa").length,
        sent, opened, clicked,
        openRatePct: sent ? +(opened / sent * 100).toFixed(1) : 0,
        clickRatePct: sent ? +(clicked / sent * 100).toFixed(1) : 0,
        couponsActive: coupons.filter((c) => c.is_active).length,
        landingsPublished: landings.filter((l) => l.status === "publicada").length,
      },
      series: { leadsDaily, revenueByCampaign, funnel, channelMix },
      topCampaigns,
    };
  });

/* ------------------------------ Coupons ------------------------------ */

export const listCoupons = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureSuperAdmin(context.userId, { resource: `${RES}:coupons:list` });
    const { data, error } = await supabaseAdmin
      .from("marketing_coupons")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Response(error.message, { status: 500 });
    return data ?? [];
  });

const couponSchema = z.object({
  id: z.string().uuid().optional(),
  code: z.string().min(2).max(40),
  description: z.string().max(280).nullish(),
  discount_type: z.enum(["percent", "fixed"]),
  discount_value: z.number().min(0),
  max_uses: z.number().int().min(0).nullish(),
  valid_from: z.string().nullish(),
  valid_until: z.string().nullish(),
  is_active: z.boolean().default(true),
});

export const upsertCoupon = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => couponSchema.parse(d))
  .handler(async ({ data, context }) => {
    await ensureSuperAdmin(context.userId, { resource: `${RES}:coupons:upsert` });
    const payload = {
      ...data,
      code: data.code.toUpperCase().trim(),
      created_by: context.userId,
    };
    const { data: row, error } = await supabaseAdmin
      .from("marketing_coupons")
      .upsert(payload, { onConflict: "id" })
      .select()
      .single();
    if (error) throw new Response(error.message, { status: 500 });
    return row;
  });

export const deleteCoupon = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureSuperAdmin(context.userId, { resource: `${RES}:coupons:delete` });
    const { error } = await supabaseAdmin.from("marketing_coupons").delete().eq("id", data.id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

/* ----------------------------- Campaigns ----------------------------- */

export const listCampaigns = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureSuperAdmin(context.userId, { resource: `${RES}:campaigns:list` });
    const { data, error } = await supabaseAdmin
      .from("marketing_campaigns")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Response(error.message, { status: 500 });
    return data ?? [];
  });

const campaignSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(2).max(120),
  description: z.string().max(500).nullish(),
  channel: z.enum(["email", "whatsapp", "landing", "multi"]),
  status: z.enum(["rascunho", "agendada", "ativa", "pausada", "concluida"]).default("rascunho"),
  audience: z.string().max(120).nullish(),
  subject: z.string().max(200).nullish(),
  content: z.string().max(20000).nullish(),
  scheduled_at: z.string().nullish(),
  coupon_id: z.string().uuid().nullish(),
});

export const upsertCampaign = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => campaignSchema.parse(d))
  .handler(async ({ data, context }) => {
    await ensureSuperAdmin(context.userId, { resource: `${RES}:campaigns:upsert` });
    const payload = { ...data, created_by: context.userId };
    const { data: row, error } = await supabaseAdmin
      .from("marketing_campaigns")
      .upsert(payload, { onConflict: "id" })
      .select()
      .single();
    if (error) throw new Response(error.message, { status: 500 });
    return row;
  });

export const setCampaignStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    id: z.string().uuid(),
    status: z.enum(["rascunho", "agendada", "ativa", "pausada", "concluida"]),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureSuperAdmin(context.userId, { resource: `${RES}:campaigns:status` });
    const nowIso = new Date().toISOString();
    const patch =
      data.status === "ativa" ? { status: data.status, started_at: nowIso } :
      data.status === "concluida" ? { status: data.status, ended_at: nowIso } :
      { status: data.status };
    const { error } = await supabaseAdmin.from("marketing_campaigns").update(patch).eq("id", data.id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

export const deleteCampaign = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureSuperAdmin(context.userId, { resource: `${RES}:campaigns:delete` });
    const { error } = await supabaseAdmin.from("marketing_campaigns").delete().eq("id", data.id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

/* --------------------------- Landing Pages --------------------------- */

export const listLandings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureSuperAdmin(context.userId, { resource: `${RES}:landings:list` });
    const { data, error } = await supabaseAdmin
      .from("marketing_landing_pages")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Response(error.message, { status: 500 });
    return data ?? [];
  });

const landingSchema = z.object({
  id: z.string().uuid().optional(),
  slug: z.string().min(2).max(80).regex(/^[a-z0-9-]+$/),
  title: z.string().min(2).max(160),
  headline: z.string().max(200).nullish(),
  subheadline: z.string().max(400).nullish(),
  cta_label: z.string().max(60).nullish(),
  cta_url: z.string().max(500).nullish(),
  status: z.enum(["rascunho", "publicada", "arquivada"]).default("rascunho"),
  campaign_id: z.string().uuid().nullish(),
});

export const upsertLanding = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => landingSchema.parse(d))
  .handler(async ({ data, context }) => {
    await ensureSuperAdmin(context.userId, { resource: `${RES}:landings:upsert` });
    const payload = { ...data, created_by: context.userId };
    const { data: row, error } = await supabaseAdmin
      .from("marketing_landing_pages")
      .upsert(payload, { onConflict: "id" })
      .select()
      .single();
    if (error) throw new Response(error.message, { status: 500 });
    return row;
  });

export const deleteLanding = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureSuperAdmin(context.userId, { resource: `${RES}:landings:delete` });
    const { error } = await supabaseAdmin.from("marketing_landing_pages").delete().eq("id", data.id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

/* ------------------------------ Sending ------------------------------ */

const sendSchema = z.object({
  campaign_id: z.string().uuid(),
  channel: z.enum(["email", "whatsapp"]),
  recipients: z.array(z.string().min(3).max(200)).min(1).max(2000),
  subject: z.string().max(200).optional(),
  body: z.string().min(1).max(20000),
});

export const sendCampaignBlast = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => sendSchema.parse(d))
  .handler(async ({ data, context }) => {
    await ensureSuperAdmin(context.userId, { resource: `${RES}:send` });

    // Registra mensagens em fila - entrega real fica para integração futura.
    const rows = data.recipients.map((r) => ({
      campaign_id: data.campaign_id,
      channel: data.channel,
      recipient: r,
      subject: data.subject ?? null,
      body: data.body,
      status: "enviado" as const,
      sent_at: new Date().toISOString(),
    }));

    const { error: insErr } = await supabaseAdmin.from("marketing_messages").insert(rows);
    if (insErr) throw new Response(insErr.message, { status: 500 });

    const { data: camp } = await supabaseAdmin
      .from("marketing_campaigns")
      .select("sent_count, status")
      .eq("id", data.campaign_id)
      .single();

    const newSent = (camp?.sent_count ?? 0) + rows.length;
    await supabaseAdmin
      .from("marketing_campaigns")
      .update({
        sent_count: newSent,
        status: camp?.status === "rascunho" || camp?.status === "agendada" ? "ativa" : camp?.status,
        started_at: new Date().toISOString(),
      })
      .eq("id", data.campaign_id);

    return { ok: true, sent: rows.length };
  });

/* ------------------------------- Leads ------------------------------- */

export const listLeads = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureSuperAdmin(context.userId, { resource: `${RES}:leads:list` });
    const { data, error } = await supabaseAdmin
      .from("marketing_leads")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) throw new Response(error.message, { status: 500 });
    return data ?? [];
  });
