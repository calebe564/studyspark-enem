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
  current_period_end: string | null;
  cancel_at_period_end: boolean | null;
  stripe_customer_id: string | null;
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
      .select("status, plan, current_period_end, cancel_at_period_end, stripe_customer_id")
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

    const channel = user
      ? supabase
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
              // Re-run env-filtered query (filter only supports a single column).
              fetchSubscription().catch(() => undefined);
            },
          )
          .subscribe()
      : null;

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [user, authLoading, fetchSubscription]);

  const isActive = (() => {
    if (!subscription) return false;
    const okStatuses: SubscriptionStatus[] = ["active", "trialing", "past_due"];
    if (okStatuses.includes(subscription.status)) {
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
    status: subscription?.status ?? "inactive",
    cancelAtPeriodEnd: subscription?.cancel_at_period_end ?? false,
    currentPeriodEnd: subscription?.current_period_end ?? null,
    plan: subscription?.plan ?? null,
    loading: authLoading || loading,
    refresh: fetchSubscription,
  };
}
