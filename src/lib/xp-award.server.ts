// Concessão de XP com verificação server-side.
//
// O XP é concedido apenas pelo servidor e com duas travas:
//  1. Chave de referência (`ref`) única por usuário: cada evento real
//     (missão do dia, ofensiva do dia, tentativa de simulado...) só pode
//     ser recompensado uma vez.
//  2. Teto diário por fonte: mesmo que o atacante invente novas
//     referências, o total de eventos por dia é limitado.
//
// Server-only: importe sempre dentro de um handler.

export const XP_SOURCES = ["mission", "streak", "simulado", "challenge", "study"] as const;
export type XpSource = (typeof XP_SOURCES)[number];

/** Valores canônicos de XP, definidos pelo servidor. */
export const XP_BY_SOURCE: Record<XpSource, number> = {
  mission: 100,
  streak: 50,
  simulado: 150,
  challenge: 120,
  study: 30,
};

/** Máximo de eventos aceitos por dia, por fonte. */
const DAILY_LIMIT: Record<XpSource, number> = {
  mission: 12,
  streak: 1,
  simulado: 8,
  challenge: 3,
  study: 12,
};

export type AwardResult =
  | { ok: true; xp: number }
  | { ok: false; reason: "duplicate" | "daily_limit" | "error" };

function startOfTodayIso() {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString();
}

function dayKey() {
  return new Date().toISOString().slice(0, 10);
}

export async function awardXpChecked(params: {
  userId: string;
  source: XpSource;
  area?: string | null;
  ref?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<AwardResult> {
  const { userId, source } = params;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  // Referência canônica do evento. Sem `ref`, cai para uma chave diária,
  // garantindo no máximo um evento por fonte por dia.
  const refKey = `${source}:${(params.ref ?? "").slice(0, 120) || dayKey()}`;
  const since = startOfTodayIso();

  // 1. Já recompensado?
  const { data: dup, error: dupErr } = await supabaseAdmin
    .from("xp_events")
    .select("id")
    .eq("user_id", userId)
    .eq("metadata->>ref_key", refKey)
    .limit(1);
  if (dupErr) return { ok: false, reason: "error" };
  if (dup && dup.length > 0) return { ok: false, reason: "duplicate" };

  // 2. Teto diário por fonte.
  const { count, error: cntErr } = await supabaseAdmin
    .from("xp_events")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("source", source)
    .gte("created_at", since);
  if (cntErr) return { ok: false, reason: "error" };
  if ((count ?? 0) >= DAILY_LIMIT[source]) return { ok: false, reason: "daily_limit" };

  const xp = XP_BY_SOURCE[source];
  const { error } = await supabaseAdmin.from("xp_events").insert({
    user_id: userId,
    source,
    area: params.area ?? null,
    xp,
    metadata: { ...(params.metadata ?? {}), ref_key: refKey } as never,
  });
  if (error) return { ok: false, reason: "error" };
  return { ok: true, xp };
}
