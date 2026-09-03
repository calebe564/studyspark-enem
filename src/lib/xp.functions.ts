import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const AREA = z.enum(["matematica", "linguagens", "humanas", "natureza"]);
const SOURCE = z.enum(["mission", "streak", "simulado", "challenge", "study"]);

const AwardInput = z.object({
  source: SOURCE,
  area: AREA.optional(),
  /** Identificador do evento real concluído (missão do dia, tentativa, etc.). */
  ref: z.string().trim().max(120).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

/**
 * XP é sempre calculado no servidor e amarrado a uma referência única,
 * com teto diário por fonte — impede inflar ranking chamando a função
 * diretamente em loop.
 */
export const awardXp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => AwardInput.parse(input))
  .handler(async ({ data, context }) => {
    const { awardXpChecked } = await import("./xp-award.server");
    const result = await awardXpChecked({
      userId: context.userId,
      source: data.source,
      area: data.area ?? null,
      ref: data.ref ?? null,
      metadata: data.metadata,
    });
    if (!result.ok) {
      if (result.reason === "error") throw new Error("Não foi possível registrar o XP.");
      return { ok: false as const, xp: 0, reason: result.reason };
    }
    return { ok: true as const, xp: result.xp };
  });


export const getMyProgress = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: progress } = await supabase
      .from("user_progress")
      .select("xp_total, level, streak_days, last_xp_date")
      .eq("user_id", userId)
      .maybeSingle();

    const since7 = new Date(Date.now() - 7 * 86400_000).toISOString();
    const since30 = new Date(Date.now() - 30 * 86400_000).toISOString();
    const [{ data: w }, { data: m }, { data: byArea }] = await Promise.all([
      supabase.from("xp_events").select("xp").eq("user_id", userId).gte("created_at", since7),
      supabase.from("xp_events").select("xp").eq("user_id", userId).gte("created_at", since30),
      supabase.from("xp_events").select("area, xp").eq("user_id", userId).not("area", "is", null),
    ]);
    const sum = (rows: { xp: number }[] | null) => (rows ?? []).reduce((s, r) => s + r.xp, 0);
    const areaTotals: Record<string, number> = {};
    (byArea ?? []).forEach((r: any) => {
      if (!r.area) return;
      areaTotals[r.area] = (areaTotals[r.area] ?? 0) + r.xp;
    });

    return {
      xp_total: progress?.xp_total ?? 0,
      level: progress?.level ?? 1,
      streak_days: progress?.streak_days ?? 0,
      last_xp_date: progress?.last_xp_date ?? null,
      weekly_xp: sum(w as any),
      monthly_xp: sum(m as any),
      by_area: areaTotals,
    };
  });

const RankInput = z.object({
  scope: z.enum(["global", "weekly", "monthly", "area"]),
  area: AREA.optional(),
});

type Row = { user_id: string; display_name: string | null; avatar_url: string | null; xp: number };

export const getRankings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => RankInput.parse(input))
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let rows: Row[] = [];

    if (data.scope === "global") {
      const { data: all, error } = await supabaseAdmin
        .from("user_progress")
        .select("user_id, xp_total")
        .gt("xp_total", 0)
        .order("xp_total", { ascending: false })
        .limit(500);
      if (error) throw new Error(error.message);
      rows = (all ?? []).map((r: any) => ({ user_id: r.user_id, display_name: null, avatar_url: null, xp: r.xp_total }));
    } else {
      const since = data.scope === "weekly"
        ? new Date(Date.now() - 7 * 86400_000).toISOString()
        : data.scope === "monthly"
        ? new Date(Date.now() - 30 * 86400_000).toISOString()
        : new Date(0).toISOString();

      let q = supabaseAdmin
        .from("xp_events")
        .select("user_id, xp")
        .gte("created_at", since);
      if (data.scope === "area" && data.area) q = q.eq("area", data.area);
      const { data: events, error } = await q.limit(20000);
      if (error) throw new Error(error.message);

      const totals = new Map<string, number>();
      (events ?? []).forEach((e: any) => totals.set(e.user_id, (totals.get(e.user_id) ?? 0) + e.xp));
      rows = [...totals.entries()]
        .map(([user_id, xp]) => ({ user_id, display_name: null, avatar_url: null, xp }))
        .sort((a, b) => b.xp - a.xp);
    }

    // Resolve display names for the top 100 + me
    const myIdx = rows.findIndex((r) => r.user_id === userId);
    const top = rows.slice(0, 100);
    const ids = new Set<string>(top.map((r) => r.user_id));
    ids.add(userId);
    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select("id, display_name, avatar_url")
      .in("id", [...ids]);
    const pmap = new Map<string, { display_name: string | null; avatar_url: string | null }>();
    (profiles ?? []).forEach((p: any) => pmap.set(p.id, { display_name: p.display_name, avatar_url: p.avatar_url }));

    const decorate = (r: Row, rank: number) => {
      const p = pmap.get(r.user_id);
      const display = p?.display_name ?? "Estudante";
      const initials = display.split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join("").toUpperCase() || "ES";
      return {
        rank,
        user_id: r.user_id,
        display_name: display,
        avatar_url: p?.avatar_url ?? null,
        initials,
        xp: r.xp,
        isYou: r.user_id === userId,
      };
    };

    const decoratedTop = top.map((r, i) => decorate(r, i + 1));
    const myRank = myIdx >= 0 ? myIdx + 1 : null;
    const me = myIdx >= 0 ? decorate(rows[myIdx], myIdx + 1) : null;

    return {
      top: decoratedTop,
      me,
      myRank,
      totalParticipants: rows.length,
    };
  });
