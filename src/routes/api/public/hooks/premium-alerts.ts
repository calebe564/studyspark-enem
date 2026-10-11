// Detector for spikes in denied premium-access attempts.
//
// Runs on a schedule (pg_cron, every ~5 minutes). Aggregates the last
// WINDOW_MINUTES of `premium_access_logs` with `outcome = 'denied'` grouped
// by (a) `resource` and (b) `metadata->>'ip'`. When a group exceeds the
// configured threshold AND there is no recent unacknowledged alert for the
// same (alert_type, alert_key), inserts a new row into
// `premium_access_alerts`. The endpoint is idempotent across overlapping
// runs thanks to the COOLDOWN_MINUTES dedup window.
//
// Public route (`/api/public/*` bypasses auth on the edge), so we still
// verify the Supabase anon key header - that is the standard pattern for
// pg_cron-invoked endpoints in this stack.

import { createFileRoute } from "@tanstack/react-router";
import { timingSafeEqual } from "node:crypto";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { loadPremiumAlertSettings } from "@/lib/premium-alert-settings.functions";

const MAX_KEYS_PER_TYPE = 200; // hard cap to keep this cheap

type DeniedRow = {
  resource: string | null;
  user_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
};

type Bucket = {
  count: number;
  users: Set<string>;
  lastSeen: string;
};

function bump(map: Map<string, Bucket>, key: string, row: DeniedRow) {
  if (!key) return;
  let b = map.get(key);
  if (!b) {
    b = { count: 0, users: new Set(), lastSeen: row.created_at };
    map.set(key, b);
  }
  b.count += 1;
  if (row.user_id) b.users.add(row.user_id);
  if (row.created_at > b.lastSeen) b.lastSeen = row.created_at;
}

async function hasRecentAlert(alertType: string, alertKey: string, cooldownMin: number) {
  const since = new Date(Date.now() - cooldownMin * 60_000).toISOString();
  const { data, error } = await supabaseAdmin
    .from("premium_access_alerts")
    .select("id")
    .eq("alert_type", alertType)
    .eq("alert_key", alertKey)
    .gte("created_at", since)
    .limit(1);
  if (error) {
    console.error("[premium-alerts] dedup lookup failed", error);
    // Fail closed: skip insert so we don't spam if the table is misbehaving.
    return true;
  }
  return (data?.length ?? 0) > 0;
}

async function detect() {
  const settings = await loadPremiumAlertSettings();
  const WINDOW_MINUTES = settings.window_minutes;
  const COOLDOWN_MINUTES = settings.cooldown_minutes;
  const RESOURCE_THRESHOLD = settings.resource_threshold;
  const IP_THRESHOLD = settings.ip_threshold;
  const ESCALATION_ALERTS = settings.escalation_alerts;
  const ESCALATION_WINDOW_MIN = settings.escalation_window_min;
  const AUTO_BLOCK_TTL_MIN_IP = settings.auto_block_ttl_min_ip;
  const AUTO_BLOCK_TTL_MIN_RESOURCE = settings.auto_block_ttl_min_resource;

  const since = new Date(Date.now() - WINDOW_MINUTES * 60_000).toISOString();

  const { data, error } = await supabaseAdmin
    .from("premium_access_logs")
    .select("resource,user_id,metadata,created_at")
    .eq("outcome", "denied")
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(5000);

  if (error) {
    console.error("[premium-alerts] failed to read denied logs", error);
    throw new Response("read_failed", { status: 500 });
  }

  const rows = (data ?? []) as DeniedRow[];

  const byResource = new Map<string, Bucket>();
  const byIp = new Map<string, Bucket>();

  for (const r of rows) {
    if (r.resource) bump(byResource, r.resource, r);
    const ip = (r.metadata && typeof r.metadata === "object"
      ? (r.metadata as Record<string, unknown>).ip
      : null);
    if (typeof ip === "string" && ip.length > 0) bump(byIp, ip, r);
  }

  const candidates: {
    alert_type: "resource_spike" | "ip_spike";
    alert_key: string;
    denied_count: number;
    unique_users: number;
    window_minutes: number;
    threshold: number;
    metadata: Record<string, unknown>;
  }[] = [];

  function collect(
    map: Map<string, Bucket>,
    type: "resource_spike" | "ip_spike",
    threshold: number,
  ) {
    const sorted = [...map.entries()]
      .filter(([, b]) => b.count >= threshold)
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, MAX_KEYS_PER_TYPE);
    for (const [key, b] of sorted) {
      candidates.push({
        alert_type: type,
        alert_key: key,
        denied_count: b.count,
        unique_users: b.users.size,
        window_minutes: WINDOW_MINUTES,
        threshold,
        metadata: { last_seen_at: b.lastSeen, window_started_at: since },
      });
    }
  }

  collect(byResource, "resource_spike", RESOURCE_THRESHOLD);
  collect(byIp, "ip_spike", IP_THRESHOLD);

  const fired: typeof candidates = [];
  const autoBlocks: Array<{
    alert_type: string;
    key: string;
    block_id: string;
    expires_at: string;
  }> = [];

  for (const c of candidates) {
    const recent = await hasRecentAlert(c.alert_type, c.alert_key, COOLDOWN_MINUTES);
    if (recent) continue;
    const { data: inserted, error: insErr } = await supabaseAdmin
      .from("premium_access_alerts")
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .insert(c as any)
      .select("id")
      .single();
    if (insErr) {
      console.error("[premium-alerts] insert failed", insErr, c);
      continue;
    }
    console.warn("[premium-alerts] SPIKE", c);
    fired.push(c);

    // Auto-mitigation: count recent alerts (including this one) for the
    // same (type, key). If escalated, install a temporary block.
    const escSince = new Date(Date.now() - ESCALATION_WINDOW_MIN * 60_000).toISOString();
    const { count: alertCount } = await supabaseAdmin
      .from("premium_access_alerts")
      .select("id", { count: "exact", head: true })
      .eq("alert_type", c.alert_type)
      .eq("alert_key", c.alert_key)
      .gte("created_at", escSince);

    if ((alertCount ?? 0) < ESCALATION_ALERTS) continue;

    // Skip if there is already an active block for this key.
    const nowIso = new Date().toISOString();
    const keyType = c.alert_type === "ip_spike" ? "ip" : "resource";
    const { data: existingBlocks } = await supabaseAdmin
      .from("premium_access_blocks")
      .select("id")
      .eq("key_type", keyType)
      .eq("key", c.alert_key)
      .is("revoked_at", null)
      .gt("expires_at", nowIso)
      .limit(1);
    if ((existingBlocks?.length ?? 0) > 0) continue;

    const ttlMin = keyType === "ip" ? AUTO_BLOCK_TTL_MIN_IP : AUTO_BLOCK_TTL_MIN_RESOURCE;
    const expiresAt = new Date(Date.now() + ttlMin * 60_000).toISOString();
    const { data: blockRow, error: blockErr } = await supabaseAdmin
      .from("premium_access_blocks")
      .insert({
        key_type: keyType,
        key: c.alert_key,
        reason: `auto_mitigation: ${alertCount} alertas em ${ESCALATION_WINDOW_MIN} min`,
        expires_at: expiresAt,
        created_by_alert_id: (inserted as { id: string } | null)?.id ?? null,
        metadata: {
          source: "auto_mitigation",
          alert_count: alertCount,
          window_minutes: ESCALATION_WINDOW_MIN,
          denied_count: c.denied_count,
          unique_users: c.unique_users,
        },
      })
      .select("id,expires_at")
      .single();
    if (blockErr) {
      console.error("[premium-alerts] auto-block insert failed", blockErr, c);
      continue;
    }
    const b = blockRow as { id: string; expires_at: string };
    console.warn("[premium-alerts] AUTO-BLOCK", {
      key_type: keyType,
      key: c.alert_key,
      ttl_min: ttlMin,
      alert_count: alertCount,
    });
    autoBlocks.push({
      alert_type: c.alert_type,
      key: c.alert_key,
      block_id: b.id,
      expires_at: b.expires_at,
    });
  }

  return {
    scanned_rows: rows.length,
    candidates: candidates.length,
    fired: fired.length,
    fired_alerts: fired,
    auto_blocks: autoBlocks,
    window_minutes: WINDOW_MINUTES,
  };
}

export const Route = createFileRoute("/api/public/hooks/premium-alerts")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        // Require a dedicated server-only secret (Authorization: Bearer <secret>
        // or `x-hook-secret` header). The Supabase anon/publishable key is
        // embedded in the client bundle, so it cannot gate this endpoint.
        const expected = process.env.PREMIUM_ALERTS_HOOK_SECRET;
        if (!expected) {
          console.error("[premium-alerts] PREMIUM_ALERTS_HOOK_SECRET not set");
          return new Response("Unauthorized", { status: 401 });
        }
        const auth = request.headers.get("authorization") ?? "";
        const bearer = auth.toLowerCase().startsWith("bearer ")
          ? auth.slice(7).trim()
          : null;
        const provided = bearer ?? request.headers.get("x-hook-secret");
        const providedBytes = Buffer.from(provided ?? "");
        const expectedBytes = Buffer.from(expected);
        if (
          providedBytes.length !== expectedBytes.length ||
          !timingSafeEqual(providedBytes, expectedBytes)
        ) {
          return new Response("Unauthorized", { status: 401 });
        }
        try {
          const result = await detect();
          return new Response(JSON.stringify({ ok: true, ...result }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        } catch (err) {
          if (err instanceof Response) return err;
          console.error("[premium-alerts] unexpected", err);
          return new Response("error", { status: 500 });
        }
      },
    },
  },
});
