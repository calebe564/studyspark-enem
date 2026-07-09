import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export type AuditLogRow = {
  id: string;
  user_id: string | null;
  actor_email: string | null;
  actor_role: string | null;
  action_type: string;
  category: string;
  target_type: string | null;
  target_id: string | null;
  description: string | null;
  ip_address: string | null;
  user_agent: string | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  metadata: Record<string, any>;
  status: string;
  created_at: string;
};

const ListInput = z.object({
  search: z.string().optional(),
  userId: z.string().optional(),
  category: z.string().optional(),
  actionType: z.string().optional(),
  status: z.string().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  limit: z.number().int().min(1).max(500).optional(),
});

export const listSecurityAudit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => ListInput.parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: isSa } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "super_admin",
    });
    if (!isSa) throw new Error("Forbidden");

    let q = supabase
      .from("security_audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(data.limit ?? 200);

    if (data.userId) q = q.eq("user_id", data.userId);
    if (data.category) q = q.eq("category", data.category);
    if (data.actionType) q = q.eq("action_type", data.actionType);
    if (data.status) q = q.eq("status", data.status);
    if (data.from) q = q.gte("created_at", data.from);
    if (data.to) q = q.lte("created_at", data.to);
    if (data.search && data.search.trim()) {
      const s = `%${data.search.trim()}%`;
      q = q.or(
        `actor_email.ilike.${s},description.ilike.${s},target_id.ilike.${s},action_type.ilike.${s}`,
      );
    }

    const { data: rows, error } = await q;
    if (error) throw error;
    return (rows ?? []) as unknown as AuditLogRow[];
  });

export const getSecurityAuditOverview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: isSa } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "super_admin",
    });
    if (!isSa) throw new Error("Forbidden");

    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const { data: rows, error } = await supabase
      .from("security_audit_logs")
      .select("category,status,action_type,created_at")
      .gte("created_at", since);
    if (error) throw error;

    const byCategory = new Map<string, number>();
    const byAction = new Map<string, number>();
    const byDay = new Map<string, number>();
    let failures = 0;
    let total = 0;
    for (const r of rows ?? []) {
      total++;
      byCategory.set(r.category, (byCategory.get(r.category) ?? 0) + 1);
      byAction.set(r.action_type, (byAction.get(r.action_type) ?? 0) + 1);
      const day = (r.created_at as string).slice(0, 10);
      byDay.set(day, (byDay.get(day) ?? 0) + 1);
      if (r.status !== "success") failures++;
    }
    return {
      total,
      failures,
      byCategory: Array.from(byCategory, ([name, value]) => ({ name, value })),
      byAction: Array.from(byAction, ([name, value]) => ({ name, value })).sort(
        (a, b) => b.value - a.value,
      ),
      daily: Array.from(byDay, ([date, value]) => ({ date, value })).sort((a, b) =>
        a.date.localeCompare(b.date),
      ),
    };
  });

const RecordInput = z.object({
  actionType: z.string().min(1),
  category: z.enum([
    "auth",
    "admin_auth",
    "change",
    "approval",
    "cancellation",
    "payment",
    "other",
  ]),
  targetType: z.string().optional(),
  targetId: z.string().optional(),
  description: z.string().optional(),
  status: z.enum(["success", "failure", "warning"]).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const recordSecurityAudit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => RecordInput.parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId, claims } = context;
    const email = (claims as { email?: string } | null)?.email ?? null;
    const { data: role } = await supabase.rpc("get_primary_role", { _user_id: userId });
    const { error } = await supabase.from("security_audit_logs").insert({
      user_id: userId,
      actor_email: email,
      actor_role: role,
      action_type: data.actionType,
      category: data.category,
      target_type: data.targetType ?? null,
      target_id: data.targetId ?? null,
      description: data.description ?? null,
      status: data.status ?? "success",
      metadata: (data.metadata ?? {}) as never,
    });
    if (error) throw error;
    return { ok: true };
  });
