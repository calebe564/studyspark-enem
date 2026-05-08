import { useEffect, useState, useCallback } from "react";
import { type StudyPlan, STORAGE_KEY } from "@/lib/studyPlan";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export function useStudyPlan() {
  const { user, loading: authLoading } = useAuth();
  const [plan, setPlanState] = useState<StudyPlan | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  // Load plan: prefer cloud (latest attempt) when authenticated, else localStorage
  useEffect(() => {
    if (authLoading) return;
    let active = true;

    (async () => {
      // local fallback first for fast paint
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw && active) setPlanState(JSON.parse(raw));
      } catch {}

      if (user) {
        const { data, error } = await supabase
          .from("diagnostic_attempts")
          .select("id, plan")
          .eq("user_id", user.id)
          .eq("is_latest", true)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (active && !error && data) {
          setPlanState(data.plan as unknown as StudyPlan);
          setAttemptId(data.id);
          try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data.plan)); } catch {}
        }
      }
      if (active) setLoaded(true);
    })();

    return () => { active = false; };
  }, [user, authLoading]);

  const persistCloud = useCallback(async (next: StudyPlan, answersOverride?: Record<string, number>) => {
    if (!user) return null;
    if (attemptId) {
      await supabase.from("diagnostic_attempts").update({
        plan: next as any,
        xp: next.xp,
        user_level: next.userLevel,
      }).eq("id", attemptId);
      return attemptId;
    }
    const { data, error } = await supabase.from("diagnostic_attempts").insert({
      user_id: user.id,
      answers: (answersOverride ?? {}) as any,
      plan: next as any,
      current_score: next.currentScore,
      target_score: next.targetScore,
      level: next.level,
      xp: next.xp,
      user_level: next.userLevel,
      is_latest: true,
    }).select("id").single();
    if (!error && data) {
      setAttemptId(data.id);
      return data.id;
    }
    return null;
  }, [user, attemptId]);

  const setPlan = useCallback((next: StudyPlan | null, answers?: Record<string, number>) => {
    setPlanState(next);
    try {
      if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {}
    if (next && user) {
      // brand new attempt -> reset attemptId to insert
      setAttemptId(null);
      void supabase.from("diagnostic_attempts")
        .update({ is_latest: false })
        .eq("user_id", user.id)
        .eq("is_latest", true)
        .then(() => persistCloud(next, answers));
    }
  }, [user, persistCloud]);

  const completeMission = useCallback((missionId: string) => {
    setPlanState((prev) => {
      if (!prev) return prev;
      const m = prev.missions.find((x) => x.id === missionId);
      if (!m || m.done) return prev;
      const next: StudyPlan = {
        ...prev,
        missions: prev.missions.map((x) => x.id === missionId ? { ...x, done: true } : x),
        xp: prev.xp + m.xp,
      };
      next.userLevel = 1 + Math.floor(next.xp / 500);
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch {}
      if (user) void persistCloud(next);
      return next;
    });
  }, [user, persistCloud]);

  const addXp = useCallback((amount: number) => {
    setPlanState((prev) => {
      if (!prev) return prev;
      const next: StudyPlan = { ...prev, xp: prev.xp + amount };
      next.userLevel = 1 + Math.floor(next.xp / 500);
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch {}
      if (user) void persistCloud(next);
      return next;
    });
  }, [user, persistCloud]);

  return { plan, loaded, setPlan, completeMission, addXp, user };
}
