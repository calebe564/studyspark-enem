import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { getStripeEnvironment } from "@/lib/stripe";

export type SubscriptionStatus =
  | "active"
  | "inactive"
  | "past_due"
  | "canceled"
  | "trialing";

export interface SubscriptionRow {
  status: SubscriptionStatus;
  plan: string | null;
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean | null;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  cakto_transaction_id: string | null;
}

export function useSubscription() {
  const { user, loading: authLoading } = useAuth();
  const [subscription, setSubscription] = useState<SubscriptionRow | null>(null);
  const [loading, setLoading] = useState(true);
  const env = getStripeEnvironment();

  const fetchSubscription = useCallback(async () => {
    if (!user) {
      setSubscription(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase
      .from("subscriptions")
      .select("status, plan, current_period_start, current_period_end, cancel_at_period_end, stripe_customer_id, stripe_subscription_id, cakto_transaction_id")
      .eq("user_id", user.id)
      .eq("environment", env)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error("Failed to load subscription", error);
      setSubscription(null);
    } else {
      setSubscription((data as SubscriptionRow | null) ?? null);
    }
    setLoading(false);
  }, [user, env]);

  useEffect(() => {
    let cancelled = false;
    if (!authLoading) {
      fetchSubscription().catch(() => {
        if (!cancelled) setLoading(false);
      });
    }

    if (!user) return () => { cancelled = true; };

    let channel: ReturnType<typeof supabase.channel> | null = null;
    let pollId: ReturnType<typeof setInterval> | null = null;

    const startPolling = () => {
      if (pollId) return;
      // Fallback: refetch every 60s when realtime is unavailable
      pollId = setInterval(() => {
        fetchSubscription().catch(() => undefined);
      }, 60_000);
    };

    try {
      channel = supabase
        .channel(`subscription:${user.id}:${Math.random().toString(36).slice(2)}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "subscriptions",
            filter: `user_id=eq.${user.id}`,
          },
          () => {
            fetchSubscription().catch(() => undefined);
          },
        )
        .subscribe((status) => {
          if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
            // Realtime indisponível - usa polling como fallback
            startPolling();
          }
        });
    } catch (err) {
      console.warn("[useSubscription] realtime indisponível, usando polling", err);
      startPolling();
    }

    return () => {
      cancelled = true;
      if (channel) {
        try { supabase.removeChannel(channel); } catch { /* noop */ }
      }
      if (pollId) clearInterval(pollId);
    };
  }, [user, authLoading, fetchSubscription]);

  const FOUNDER_EMAILS = [
    "calebesouzamartins45@gmail.com",
    "calebemartinssouza45@gmail.com",
  ];
  const isFounder = !!user?.email && FOUNDER_EMAILS.includes(user.email.toLowerCase());

  const isActive = (() => {
    if (isFounder) return true;
    if (!subscription) return false;
    const okStatuses: SubscriptionStatus[] = ["active", "trialing", "past_due"];
    if (okStatuses.includes(subscription.status)) {
      // past_due = pagamento falhou: só mantém acesso até o fim do período já
      // pago. Sem data limite registrada, não há como garantir que houve
      // pagamento, então o acesso não é concedido.
      if (subscription.status === "past_due") {
        if (!subscription.current_period_end) return false;
        return new Date(subscription.current_period_end).getTime() > Date.now();
      }
      if (subscription.current_period_end) {
        return new Date(subscription.current_period_end).getTime() > Date.now();
      }
      return true;
    }
    // Canceled but still inside paid period (cancel at period end)
    if (subscription.status === "canceled" && subscription.current_period_end) {
      return new Date(subscription.current_period_end).getTime() > Date.now();
    }
    return false;
  })();

  return {
    subscription,
    isActive,
    isPremium: isActive,
    isFounder,
    status: isFounder ? "active" : (subscription?.status ?? "inactive"),
    cancelAtPeriodEnd: isFounder ? false : (subscription?.cancel_at_period_end ?? false),
    currentPeriodEnd: subscription?.current_period_end ?? null,
    plan: isFounder ? "founder" : (subscription?.plan ?? null),
    loading: authLoading || loading,
    refresh: fetchSubscription,
  };
}
