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
