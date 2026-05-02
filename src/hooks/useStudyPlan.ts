import { useEffect, useState, useCallback } from "react";
import { type StudyPlan, STORAGE_KEY } from "@/lib/studyPlan";

export function useStudyPlan() {
  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setPlan(JSON.parse(raw) as StudyPlan);
    } catch {}
    setLoaded(true);
  }, []);

  const save = useCallback((next: StudyPlan | null) => {
    setPlan(next);
    try {
      if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {}
  }, []);

  const completeMission = useCallback((missionId: string) => {
    setPlan((prev) => {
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
      return next;
    });
  }, []);

  return { plan, loaded, setPlan: save, completeMission };
}
