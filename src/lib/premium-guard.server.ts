// Server-only premium gate. Throws a 402/403 Response when the user lacks
// an active subscription and is not an admin. Use inside server fn handlers
// that protect premium content (lessons, simulado questions, AI features).
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type PremiumCheck = {
  userId: string;
  isAdmin: boolean;
  hasActiveSubscription: boolean;
};

/**
 * Throws if the userId is neither an admin nor has an active subscription.
 * Returns the resolved flags on success so callers can branch if needed.
 */
export async function ensurePremium(userId: string): Promise<PremiumCheck> {
  const [{ data: hasSub, error: subErr }, { data: roleRows, error: roleErr }] =
    await Promise.all([
      supabaseAdmin.rpc("has_active_subscription", { _user_id: userId }),
      supabaseAdmin.from("user_roles").select("role").eq("user_id", userId),
    ]);

  if (subErr || roleErr) {
    console.error("[premium-guard] lookup failed", { subErr, roleErr });
    throw new Response("Falha ao validar assinatura.", { status: 500 });
  }

  const isAdmin = (roleRows ?? []).some((r) => r.role === "admin");
  const hasActiveSubscription = hasSub === true;

  if (!isAdmin && !hasActiveSubscription) {
    throw new Response("Assinatura premium necessária.", { status: 402 });
  }

  return { userId, isAdmin, hasActiveSubscription };
}
