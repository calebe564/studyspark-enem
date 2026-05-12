import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database } from "@/integrations/supabase/types";

/**
 * POST /api/admin/ensure-seed
 *
 * Endpoint protegido que executa `public.ensure_admin_seed()` com a service
 * role. Requer um JWT de um usuário com papel `admin` no header
 * `Authorization: Bearer <token>`.
 *
 * A função RPC já teve EXECUTE revogado de anon/authenticated, portanto este
 * endpoint é o único caminho aprovado para reaplicar o seed em produção.
 */
/**
 * CSRF protection:
 * 1. Custom header `X-Requested-With: ensure-admin-seed` é obrigatório.
 *    Browsers só permitem esse header em fetch/XHR (não em <form> ou <img>),
 *    e ele força preflight CORS — bloqueando ataques cross-site simples.
 * 2. Origin/Referer (quando presente) precisa bater com o host da requisição.
 *    Isso bloqueia chamadas vindas de outros sites.
 */
function checkCsrf(request: Request):
  | { ok: true }
  | { ok: false; status: number; message: string } {
  const xrw = request.headers.get("x-requested-with");
  if (xrw !== "ensure-admin-seed") {
    return { ok: false, status: 403, message: "CSRF: missing X-Requested-With" };
  }

  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  const source = origin ?? referer;
  if (source) {
    let sourceHost: string;
    try {
      sourceHost = new URL(source).host;
    } catch {
      return { ok: false, status: 403, message: "CSRF: invalid origin" };
    }
    const requestHost = new URL(request.url).host;
    if (sourceHost !== requestHost) {
      return { ok: false, status: 403, message: "CSRF: cross-site request blocked" };
    }
  }

  return { ok: true };
}

async function requireAdmin(request: Request): Promise<
  | { ok: true; userId: string; email: string | null }
  | { ok: false; status: number; message: string }
> {
  const auth = request.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) {
    return { ok: false, status: 401, message: "Missing bearer token" };
  }
  const token = auth.slice(7).trim();
  if (!token) {
    return { ok: false, status: 401, message: "Empty bearer token" };
  }

  const SUPABASE_URL = process.env.SUPABASE_URL!;
  const PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY!;
  if (!SUPABASE_URL || !PUBLISHABLE_KEY) {
    return { ok: false, status: 500, message: "Server not configured" };
  }

  const userClient = createClient<Database>(SUPABASE_URL, PUBLISHABLE_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userData, error: userErr } = await userClient.auth.getUser(token);
  if (userErr || !userData?.user) {
    return { ok: false, status: 401, message: "Invalid token" };
  }

  // Verifica papel admin com a service role para evitar depender de RLS
  const { data: roleRow, error: roleErr } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userData.user.id)
    .eq("role", "admin")
    .maybeSingle();

  if (roleErr) {
    return { ok: false, status: 500, message: "Role check failed" };
  }
  if (!roleRow) {
    return { ok: false, status: 403, message: "Forbidden: admin role required" };
  }

  return { ok: true, userId: userData.user.id, email: userData.user.email ?? null };
}

function extractClientMeta(request: Request) {
  const h = request.headers;
  const ip =
    h.get("cf-connecting-ip") ||
    h.get("x-real-ip") ||
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    null;
  const userAgent = h.get("user-agent") || null;
  return { ip, userAgent };
}

async function logAttempt(params: {
  userId: string | null;
  email: string | null;
  status: "success" | "fail";
  request: Request;
  metadata?: Record<string, unknown>;
}) {
  const { ip, userAgent } = extractClientMeta(params.request);
  try {
    await supabaseAdmin.from("admin_access_logs").insert({
      user_id: params.userId,
      email: params.email,
      action: "ensure_admin_seed",
      status: params.status,
      ip_address: ip,
      user_agent: userAgent,
      metadata: (params.metadata ?? {}) as never,
    });
  } catch {
    /* ignore logging failures */
  }
}

export const Route = createFileRoute("/api/admin/ensure-seed")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const csrf = checkCsrf(request);
        if (!csrf.ok) {
          await logAttempt({ request,
            userId: null,
            email: null,
            status: "fail",
            metadata: { reason: csrf.message },
          });
          return new Response(JSON.stringify({ error: csrf.message }), {
            status: csrf.status,
            headers: { "Content-Type": "application/json" },
          });
        }

        const guard = await requireAdmin(request);
        if (!guard.ok) {
          await logAttempt({ request,
            userId: null,
            email: null,
            status: "fail",
            metadata: { reason: guard.message },
          });
          return new Response(JSON.stringify({ error: guard.message }), {
            status: guard.status,
            headers: { "Content-Type": "application/json" },
          });
        }

        // ensure_admin_seed was removed because it contained a hardcoded
        // plaintext admin password. Admin seeding must now be done via the
        // Lovable Cloud → Users panel.
        await logAttempt({ request,
          userId: guard.userId,
          email: guard.email,
          status: "fail",
          metadata: { reason: "ensure_admin_seed removed; seed via Cloud UI" },
        });
        return new Response(
          JSON.stringify({ error: "Endpoint disabled. Seed the admin user manually via Lovable Cloud → Users." }),
          { status: 410, headers: { "Content-Type": "application/json" } },
        );

        await logAttempt({ request,
          userId: guard.userId,
          email: guard.email,
          status: "success",
        });

        return new Response(
          JSON.stringify({ ok: true, message: "Admin seed reaplicado." }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
