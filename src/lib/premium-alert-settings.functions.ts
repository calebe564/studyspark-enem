import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type PremiumAlertSettings = {
  window_minutes: number;
  cooldown_minutes: number;
  resource_threshold: number;
  ip_threshold: number;
  escalation_alerts: number;
  escalation_window_min: number;
  auto_block_ttl_min_ip: number;
  auto_block_ttl_min_resource: number;
  updated_by: string | null;
  updated_at: string;
};

export const DEFAULT_PREMIUM_ALERT_SETTINGS: PremiumAlertSettings = {
  window_minutes: 10,
  cooldown_minutes: 30,
  resource_threshold: 15,
  ip_threshold: 10,
  escalation_alerts: 3,
  escalation_window_min: 60,
  auto_block_ttl_min_ip: 60,
  auto_block_ttl_min_resource: 30,
  updated_by: null,
  updated_at: new Date(0).toISOString(),
};

async function assertAdmin(userId: string) {
  const { data: roles } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId);
  if (!roles?.some((r) => r.role === "admin")) {
    throw new Response("Forbidden", { status: 403 });
  }
}

export async function loadPremiumAlertSettings(): Promise<PremiumAlertSettings> {
  const { data, error } = await supabaseAdmin
    .from("premium_alert_settings")
    .select("*")
    .eq("id", true)
    .maybeSingle();
  if (error) {
    console.error("[premium-alert-settings] load failed", error);
    return DEFAULT_PREMIUM_ALERT_SETTINGS;
  }
  if (!data) return DEFAULT_PREMIUM_ALERT_SETTINGS;
  return data as unknown as PremiumAlertSettings;
}

export const getPremiumAlertSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    return { settings: await loadPremiumAlertSettings() };
  });

const UpdateInput = z.object({
  window_minutes: z.number().int().min(1).max(240),
  cooldown_minutes: z.number().int().min(1).max(1440),
  resource_threshold: z.number().int().min(1).max(10000),
  ip_threshold: z.number().int().min(1).max(10000),
  escalation_alerts: z.number().int().min(1).max(100),
  escalation_window_min: z.number().int().min(1).max(1440),
  auto_block_ttl_min_ip: z.number().int().min(1).max(10080),
  auto_block_ttl_min_resource: z.number().int().min(1).max(10080),
});

export const updatePremiumAlertSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => UpdateInput.parse(d))
  .handler(async ({ context, data }) => {
    await assertAdmin(context.userId);
    const { data: row, error } = await supabaseAdmin
      .from("premium_alert_settings")
      .upsert(
        { id: true, ...data, updated_by: context.userId, updated_at: new Date().toISOString() },
        { onConflict: "id" },
      )
      .select("*")
      .single();
    if (error) throw new Response(error.message, { status: 500 });
    return { settings: row as unknown as PremiumAlertSettings };
  });
