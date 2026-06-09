// Background trigger that asks the server to create smart in-app notifications
// based on the local study state. Throttled per type via localStorage.
import { useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { createSmartNotification } from "@/lib/notifications.functions";
import { useStudyPlan } from "@/hooks/useStudyPlan";
import { supabase } from "@/integrations/supabase/client";
import { loadReviews, bucketReviews } from "@/lib/reviews";

const LAST_KEY = "be:notifs:server:lastgen";
const THROTTLE_MS = 30 * 60 * 1000; // 30 min between server-side generation passes

export function useSmartNotificationsTrigger() {
  const { plan, loaded } = useStudyPlan();
  const create = useServerFn(createSmartNotification);

  useEffect(() => {
    if (!loaded) return;
    let cancelled = false;

    const run = async () => {
      const { data } = await supabase.auth.getUser();
      if (!data.user || cancelled) return;

      const last = Number(localStorage.getItem(LAST_KEY) || 0);
      if (Date.now() - last < THROTTLE_MS) return;

      const tasks: Array<{ type: any; context: any; when: boolean }> = [];

      // 1. Streak risk: no activity for >= 22h and current streak > 0
      const lastActive = Number(localStorage.getItem("be:lastActive") || Date.now());
      const hoursIdle = (Date.now() - lastActive) / 3_600_000;
      if (plan && plan.streak > 0 && hoursIdle >= 22) {
        tasks.push({
          type: "streak_risk",
          context: { days: Math.max(1, Math.floor(hoursIdle / 24)), streak: plan.streak },
          when: true,
        });
      }

      // 2. Pending missions, only after noon
      if (plan) {
        const pending = plan.missions.filter((m) => !m.done && !m.premium).length;
        const hour = new Date().getHours();
        if (pending > 0 && hour >= 12) {
          tasks.push({ type: "mission_pending", context: { pending }, when: true });
        }
      }

      // 3. Weekly goal at risk
      if (plan) {
        const dow = new Date().getDay();
        const done = plan.missions.filter((m) => m.done).length;
        const ratio = done / Math.max(1, plan.missions.length);
        if (dow >= 4 && ratio < 0.5) {
          tasks.push({ type: "weekly_goal", context: { ratio, done }, when: true });
        }
      }

      // 4. Reviews due
      try {
        const reviews = loadReviews();
        if (reviews.length) {
          const b = bucketReviews(reviews);
          const due = b.overdue.length + b.today.length;
          if (due > 0) tasks.push({ type: "review_due", context: { due }, when: true });
        }
      } catch { /* noop */ }

      for (const t of tasks) {
        if (cancelled) return;
        try { await create({ data: { type: t.type, context: t.context } }); } catch { /* noop */ }
      }

      try { localStorage.setItem(LAST_KEY, String(Date.now())); } catch {}
    };

    // initial + every 15 min
    run();
    const id = setInterval(run, 15 * 60 * 1000);
    return () => { cancelled = true; clearInterval(id); };
  }, [loaded, plan, create]);
}
