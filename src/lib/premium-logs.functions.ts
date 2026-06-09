import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const OUTCOMES = ["allowed", "denied"] as const;
export type PremiumLogOutcome = (typeof OUTCOMES)[number];

export interface PremiumLogRow {
  id: string;
  created_at: string;
  user_id: string | null;
  user_display_name: string | null;
  resource: string;
  outcome: string;
  reason: string | null;
  is_admin: boolean;
  has_active_subscription: boolean;
  metadata: Record<string, any>;
}

export interface PremiumLogsResult {
  rows: PremiumLogRow[];
  total: number;
  page: number;
  pageSize: number;
  facets: {
    resources: string[];
    outcomes: string[];
  };
}

const META_KEY_RE = /^[A-Za-z0-9_][A-Za-z0-9_.\-]{0,63}$/;
const MetaFilterSchema = z.object({
  key: z.string().trim().regex(META_KEY_RE, "Chave inválida"),
  op: z.enum(["eq", "ilike", "neq", "exists", "missing"]).default("eq"),
  value: z.string().trim().max(200).optional(),
});
export type PremiumMetaFilter = z.infer<typeof MetaFilterSchema>;

const InputSchema = z.object({
  userQuery: z.string().trim().max(120).optional(),
  resource: z.string().trim().max(200).optional(),
  outcome: z.enum(OUTCOMES).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  metadataFilters: z.array(MetaFilterSchema).max(10).optional(),
  page: z.number().int().min(1).max(1000).default(1),
  pageSize: z.number().int().min(10).max(200).default(50),
  sortColumn: z.enum(["created_at", "user_id", "resource", "outcome"]).default("created_at"),
  sortDirection: z.enum(["asc", "desc"]).default("desc"),
});

async function ensureAdmin(userId: string) {
  const { data: isAdmin, error } = await supabaseAdmin.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (error || !isAdmin) throw new Response("Forbidden", { status: 403 });
}

export const listPremiumAccessLogs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => InputSchema.parse(input ?? {}))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context.userId);

    // Resolve userQuery → user_ids via profiles (display_name) or raw uuid
    let userIdFilter: string[] | null = null;
    if (data.userQuery) {
      const q = data.userQuery;
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(q);
      if (isUuid) {
        userIdFilter = [q];
      } else {
        const { data: profs } = await supabaseAdmin
          .from("profiles")
          .select("id")
          .ilike("display_name", `%${q}%`)
          .limit(200);
        userIdFilter = (profs ?? []).map((p) => p.id);
        if (userIdFilter.length === 0) {
          return {
            rows: [],
            total: 0,
            page: data.page,
            pageSize: data.pageSize,
            facets: { resources: [], outcomes: [...OUTCOMES] },
          };
        }
      }
    }

    let query = supabaseAdmin
      .from("premium_access_logs")
      .select(
        "id, created_at, user_id, resource, outcome, reason, is_admin, has_active_subscription, metadata",
        { count: "exact" },
      )
      .order(data.sortColumn, { ascending: data.sortDirection === "asc" });

    if (data.resource) query = query.ilike("resource", `%${data.resource}%`);
    if (data.outcome) query = query.eq("outcome", data.outcome);
    if (data.from) query = query.gte("created_at", data.from);
    if (data.to) query = query.lte("created_at", data.to);
    if (userIdFilter) query = query.in("user_id", userIdFilter);

    // Metadata key/value filters — PostgREST JSONB operators
    for (const mf of data.metadataFilters ?? []) {
      const path = `metadata->>${mf.key}`;
      if (mf.op === "exists") {
        query = query.not(path, "is", null);
      } else if (mf.op === "missing") {
        query = query.is(path, null);
      } else if (mf.value !== undefined && mf.value !== "") {
        if (mf.op === "ilike") query = query.ilike(path, `%${mf.value}%`);
        else if (mf.op === "neq") query = query.neq(path, mf.value);
        else query = query.eq(path, mf.value);
      }
    }

    const fromIdx = (data.page - 1) * data.pageSize;
    const toIdx = fromIdx + data.pageSize - 1;
    query = query.range(fromIdx, toIdx);

    const { data: rows, error, count } = await query;
    if (error) throw new Response(error.message, { status: 500 });

    // Lookup display_names for the page
    const ids = Array.from(new Set((rows ?? []).map((r) => r.user_id).filter(Boolean))) as string[];
    const nameById = new Map<string, string>();
    if (ids.length > 0) {
      const { data: profs } = await supabaseAdmin
        .from("profiles")
        .select("id, display_name")
        .in("id", ids);
      for (const p of profs ?? []) nameById.set(p.id, p.display_name ?? "");
    }

    // Facets: distinct resources observed in recent window (last 1000)
    const { data: recent } = await supabaseAdmin
      .from("premium_access_logs")
      .select("resource")
      .order("created_at", { ascending: false })
      .limit(1000);
    const resources = Array.from(
      new Set((recent ?? []).map((r) => r.resource).filter(Boolean)),
    ).sort();

    const result: PremiumLogsResult = {
      rows: (rows ?? []).map((r) => ({
        id: r.id,
        created_at: r.created_at,
        user_id: r.user_id,
        user_display_name: r.user_id ? nameById.get(r.user_id) ?? null : null,
        resource: r.resource,
        outcome: r.outcome,
        reason: r.reason,
        is_admin: r.is_admin,
        has_active_subscription: r.has_active_subscription,
        metadata: (r.metadata ?? {}) as Record<string, any>,
      })),
      total: count ?? 0,
      page: data.page,
      pageSize: data.pageSize,
      facets: { resources, outcomes: [...OUTCOMES] },
    };
    return result;
  });
