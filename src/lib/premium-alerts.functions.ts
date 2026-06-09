import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type PremiumAlertRow = {
  id: string;
  alert_type: "resource_spike" | "ip_spike";
  alert_key: string;
  denied_count: number;
  unique_users: number;
  window_minutes: number;
  threshold: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  metadata: Record<string, any> | null;
  acknowledged_at: string | null;
  acknowledged_by: string | null;
  created_at: string;
};

const ListInput = z
  .object({
    alertType: z.enum(["all", "resource_spike", "ip_spike"]).optional(),
    onlyUnacknowledged: z.boolean().optional(),
    limit: z.number().int().min(1).max(200).optional(),
  })
  .optional();

export const listPremiumAlerts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ListInput.parse(d) ?? {})
  .handler(async ({ context, data }) => {
    const { userId } = context;
    const { data: roles } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    if (!roles?.some((r) => r.role === "admin")) {
      throw new Response("Forbidden", { status: 403 });
    }

    let q = supabaseAdmin
      .from("premium_access_alerts")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(data.limit ?? 100);

    if (data.alertType && data.alertType !== "all") {
      q = q.eq("alert_type", data.alertType);
    }
    if (data.onlyUnacknowledged) {
      q = q.is("acknowledged_at", null);
    }

    const { data: rows, error } = await q;
    if (error) throw new Response(error.message, { status: 500 });
    return { rows: (rows ?? []) as unknown as PremiumAlertRow[] };
  });

export const acknowledgePremiumAlert = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const { userId } = context;
    const { data: roles } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    if (!roles?.some((r) => r.role === "admin")) {
      throw new Response("Forbidden", { status: 403 });
    }
    const { error } = await supabaseAdmin
      .from("premium_access_alerts")
      .update({ acknowledged_at: new Date().toISOString(), acknowledged_by: userId })
      .eq("id", data.id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

export type PremiumAlertDeniedLog = {
  id: string;
  user_id: string | null;
  resource: string;
  reason: string | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  metadata: Record<string, any> | null;
  created_at: string;
  display_name: string | null;
};

export const getPremiumAlertDetail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        limit: z.number().int().min(1).max(500).optional(),
        windowPaddingMinutes: z.number().int().min(0).max(120).optional(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    const { userId } = context;
    const { data: roles } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    if (!roles?.some((r) => r.role === "admin")) {
      throw new Response("Forbidden", { status: 403 });
    }

    const { data: alert, error: aErr } = await supabaseAdmin
      .from("premium_access_alerts")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (aErr) throw new Response(aErr.message, { status: 500 });
    if (!alert) throw new Response("Not found", { status: 404 });

    const a = alert as unknown as PremiumAlertRow;
    const pad = data.windowPaddingMinutes ?? 2;
    const triggeredAt = new Date(a.created_at).getTime();
    const since = new Date(
      triggeredAt - (a.window_minutes + pad) * 60_000,
    ).toISOString();
    const until = new Date(triggeredAt + pad * 60_000).toISOString();

    let q = supabaseAdmin
      .from("premium_access_logs")
      .select("id,user_id,resource,reason,metadata,created_at")
      .eq("outcome", "denied")
      .gte("created_at", since)
      .lte("created_at", until)
      .order("created_at", { ascending: false })
      .limit(data.limit ?? 200);

    if (a.alert_type === "resource_spike") {
      q = q.eq("resource", a.alert_key);
    } else {
      q = q.eq("metadata->>ip", a.alert_key);
    }

    const { data: logs, error: lErr } = await q;
    if (lErr) throw new Response(lErr.message, { status: 500 });

    const rows = (logs ?? []) as Array<{
      id: string;
      user_id: string | null;
      resource: string;
      reason: string | null;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      metadata: Record<string, any> | null;
      created_at: string;
    }>;

    const userIds = [...new Set(rows.map((r) => r.user_id).filter((v): v is string => !!v))];
    const nameMap = new Map<string, string>();
    if (userIds.length > 0) {
      const { data: profiles } = await supabaseAdmin
        .from("profiles")
        .select("id, display_name")
        .in("id", userIds);
      for (const p of (profiles ?? []) as Array<{ id: string; display_name: string | null }>) {
        if (p?.id) nameMap.set(p.id, p.display_name ?? "");
      }
    }

    const enriched: PremiumAlertDeniedLog[] = rows.map((r) => ({
      ...r,
      display_name: r.user_id ? nameMap.get(r.user_id) ?? null : null,
    }));

    const byResource = new Map<string, number>();
    const byIp = new Map<string, number>();
    const byReason = new Map<string, number>();
    const byUser = new Map<string, number>();
    for (const r of enriched) {
      byResource.set(r.resource, (byResource.get(r.resource) ?? 0) + 1);
      byReason.set(r.reason ?? "—", (byReason.get(r.reason ?? "—") ?? 0) + 1);
      const ip = r.metadata && typeof r.metadata === "object" ? (r.metadata.ip as string | undefined) : undefined;
      if (typeof ip === "string" && ip.length > 0) byIp.set(ip, (byIp.get(ip) ?? 0) + 1);
      const u = r.user_id ?? "anon";
      byUser.set(u, (byUser.get(u) ?? 0) + 1);
    }
    const top = (m: Map<string, number>, n = 8) =>
      [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([key, count]) => ({ key, count }));

    const uniqueUsers = new Set(enriched.filter((r) => r.user_id).map((r) => r.user_id));

    return {
      alert: a,
      window: { since, until },
      logs: enriched,
      totals: {
        denied: enriched.length,
        unique_users: uniqueUsers.size,
        unique_ips: byIp.size,
        anonymous: enriched.filter((r) => !r.user_id).length,
      },
      top: {
        by_resource: top(byResource),
        by_ip: top(byIp),
        by_reason: top(byReason),
        by_user: top(byUser),
      },
    };
  });
