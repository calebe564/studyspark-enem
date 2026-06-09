import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type PremiumBlockRow = {
  id: string;
  key_type: "ip" | "resource";
  key: string;
  reason: string;
  expires_at: string;
  created_by_alert_id: string | null;
  created_by_user: string | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  metadata: Record<string, any> | null;
  revoked_at: string | null;
  revoked_by: string | null;
  created_at: string;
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

const ListInput = z
  .object({
    status: z.enum(["all", "active", "expired", "revoked"]).optional(),
    keyType: z.enum(["all", "ip", "resource"]).optional(),
    limit: z.number().int().min(1).max(500).optional(),
  })
  .optional();

export const listPremiumBlocks = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ListInput.parse(d) ?? {})
  .handler(async ({ context, data }) => {
    await assertAdmin(context.userId);
    let q = supabaseAdmin
      .from("premium_access_blocks")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(data.limit ?? 100);

    const nowIso = new Date().toISOString();
    if (data.status === "active") q = q.is("revoked_at", null).gt("expires_at", nowIso);
    if (data.status === "expired") q = q.is("revoked_at", null).lte("expires_at", nowIso);
    if (data.status === "revoked") q = q.not("revoked_at", "is", null);
    if (data.keyType && data.keyType !== "all") q = q.eq("key_type", data.keyType);

    const { data: rows, error } = await q;
    if (error) throw new Response(error.message, { status: 500 });
    return { rows: (rows ?? []) as unknown as PremiumBlockRow[] };
  });

const CreateInput = z.object({
  keyType: z.enum(["ip", "resource"]),
  key: z.string().min(1).max(200),
  ttlMinutes: z.number().int().min(1).max(60 * 24 * 7),
  reason: z.string().min(1).max(500),
  alertId: z.string().uuid().optional(),
});

export const createPremiumBlock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => CreateInput.parse(d))
  .handler(async ({ context, data }) => {
    await assertAdmin(context.userId);
    const expiresAt = new Date(Date.now() + data.ttlMinutes * 60_000).toISOString();
    const { data: row, error } = await supabaseAdmin
      .from("premium_access_blocks")
      .insert({
        key_type: data.keyType,
        key: data.key,
        reason: data.reason,
        expires_at: expiresAt,
        created_by_alert_id: data.alertId ?? null,
        created_by_user: context.userId,
        metadata: { source: "manual" },
      })
      .select("*")
      .single();
    if (error) throw new Response(error.message, { status: 500 });
    return { row: row as unknown as PremiumBlockRow };
  });

export const revokePremiumBlock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    await assertAdmin(context.userId);
    const { error } = await supabaseAdmin
      .from("premium_access_blocks")
      .update({ revoked_at: new Date().toISOString(), revoked_by: context.userId })
      .eq("id", data.id)
      .is("revoked_at", null);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

export const extendPremiumBlock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ id: z.string().uuid(), additionalMinutes: z.number().int().min(1).max(60 * 24) }).parse(d),
  )
  .handler(async ({ context, data }) => {
    await assertAdmin(context.userId);
    const { data: cur, error: e1 } = await supabaseAdmin
      .from("premium_access_blocks")
      .select("expires_at")
      .eq("id", data.id)
      .maybeSingle();
    if (e1) throw new Response(e1.message, { status: 500 });
    if (!cur) throw new Response("Not found", { status: 404 });
    const base = Math.max(Date.now(), new Date((cur as { expires_at: string }).expires_at).getTime());
    const newExpires = new Date(base + data.additionalMinutes * 60_000).toISOString();
    const { error } = await supabaseAdmin
      .from("premium_access_blocks")
      .update({ expires_at: newExpires })
      .eq("id", data.id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true, expires_at: newExpires };
  });
