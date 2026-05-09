import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export type SubscriptionStatus =
  | "active"
  | "inactive"
  | "past_due"
  | "canceled"
  | "trialing";

interface SubscriptionRow {
  status: SubscriptionStatus;
  plan: string | null;
  current_period_end: string | null;
}

export function useSubscription() {
  const { user, loading: authLoading } = useAuth();
  const [subscription, setSubscription] = useState<SubscriptionRow | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!user) {
        if (!cancelled) {
          setSubscription(null);
          setLoading(false);
        }
        return;
      }
      setLoading(true);
      const { data, error } = await supabase
        .from("subscriptions")
        .select("status, plan, current_period_end")
        .eq("user_id", user.id)
        .maybeSingle();

      if (cancelled) return;
      if (error) {
        console.error("Failed to load subscription", error);
        setSubscription(null);
      } else {
        setSubscription((data as SubscriptionRow | null) ?? null);
      }
      setLoading(false);
    }

    if (!authLoading) load();

    // Realtime: keep status in sync if it changes server-side
    const channel = user
      ? supabase
          .channel(`subscription:${user.id}`)
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "subscriptions",
              filter: `user_id=eq.${user.id}`,
            },
            (payload) => {
              const next = payload.new as SubscriptionRow | undefined;
              if (next) setSubscription(next);
            },
          )
          .subscribe()
      : null;

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [user, authLoading]);

  const isActive = (() => {
    if (!subscription) return false;
    if (!["active", "trialing"].includes(subscription.status)) return false;
    if (subscription.current_period_end) {
      return new Date(subscription.current_period_end).getTime() > Date.now();
    }
    return true;
  })();

  return {
    subscription,
    isActive,
    isPremium: isActive,
    status: subscription?.status ?? "inactive",
    loading: authLoading || loading,
  };
}
