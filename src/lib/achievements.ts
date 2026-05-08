import type { StudyPlan } from "@/lib/studyPlan";

export type Rarity = "comum" | "raro" | "epico" | "lendario";

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  emoji: string;
  rarity: Rarity;
  category: "estudo" | "streak" | "social" | "marco";
  goal: number;
  /** Pulls a number from plan + stats representing current progress. */
  metric: (plan: StudyPlan | null, stats: AchievementStats) => number;
  xp: number;
}

export interface AchievementStats {
  questionsAnswered: number;
  redacoesSent: number;
  simuladosCompleted: number;
  aulasWatched: number;
  reviewsDone: number;
}

export interface UnlockedRecord {
  id: string;
  unlockedAt: number;
}

const STATS_KEY = "be:ach:stats";
const UNLOCKED_KEY = "be:ach:unlocked";

export const DEFAULT_STATS: AchievementStats = {
  questionsAnswered: 0,
  redacoesSent: 0,
  simuladosCompleted: 0,
  aulasWatched: 0,
  reviewsDone: 0,
};

export function loadStats(): AchievementStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    return raw ? { ...DEFAULT_STATS, ...JSON.parse(raw) } : DEFAULT_STATS;
  } catch { return DEFAULT_STATS; }
}
export function saveStats(s: AchievementStats) {
  try { localStorage.setItem(STATS_KEY, JSON.stringify(s)); } catch {}
}
export function bumpStat(key: keyof AchievementStats, by = 1) {
  const next = { ...loadStats(), [key]: loadStats()[key] + by };
  saveStats(next);
  return next;
}

export function loadUnlocked(): UnlockedRecord[] {
  try { return JSON.parse(localStorage.getItem(UNLOCKED_KEY) || "[]"); } catch { return []; }
}
export function saveUnlocked(items: UnlockedRecord[]) {
  try { localStorage.setItem(UNLOCKED_KEY, JSON.stringify(items)); } catch {}
}

export const RARITY_META: Record<Rarity, {
  label: string;
  gradient: string;
  glow: string;
  border: string;
  text: string;
  badgeBg: string;
}> = {
  comum: {
    label: "Comum",
    gradient: "from-slate-400 to-slate-600",
    glow: "shadow-[0_0_30px_-10px_rgba(148,163,184,0.6)]",
    border: "border-slate-400/40",
    text: "text-slate-500",
    badgeBg: "bg-slate-500/15 text-slate-500 border-slate-500/30",
  },
  raro: {
    label: "Raro",
    gradient: "from-blue-400 to-cyan-500",
    glow: "shadow-[0_0_40px_-10px_rgba(59,130,246,0.7)]",
    border: "border-blue-400/50",
    text: "text-blue-500",
    badgeBg: "bg-blue-500/15 text-blue-500 border-blue-500/30",
  },
  epico: {
    label: "Épico",
    gradient: "from-fuchsia-500 to-violet-600",
    glow: "shadow-[0_0_50px_-10px_rgba(217,70,239,0.8)]",
    border: "border-fuchsia-400/50",
    text: "text-fuchsia-500",
    badgeBg: "bg-fuchsia-500/15 text-fuchsia-500 border-fuchsia-500/30",
  },
  lendario: {
    label: "Lendário",
    gradient: "from-amber-300 via-orange-400 to-rose-500",
    glow: "shadow-[0_0_60px_-8px_rgba(251,146,60,0.9)]",
    border: "border-amber-400/60",
    text: "text-amber-500",
    badgeBg: "bg-amber-500/15 text-amber-500 border-amber-500/30",
  },
};

export const ACHIEVEMENTS: AchievementDef[] = [
  // --- ESTUDO ---
  {
    id: "first_question", title: "Primeira questão", description: "Responda sua primeira questão na plataforma.",
    emoji: "🎯", rarity: "comum", category: "estudo", goal: 1, xp: 25,
    metric: (_, s) => s.questionsAnswered,
  },
  {
    id: "q100", title: "Centurião", description: "Resolva 100 questões.",
    emoji: "💯", rarity: "raro", category: "estudo", goal: 100, xp: 200,
    metric: (_, s) => s.questionsAnswered,
  },
  {
    id: "q500", title: "Mestre das questões", description: "Resolva 500 questões.",
    emoji: "🧠", rarity: "epico", category: "estudo", goal: 500, xp: 500,
    metric: (_, s) => s.questionsAnswered,
  },
  {
    id: "q1000", title: "Lenda viva do ENEM", description: "Resolva 1.000 questões.",
    emoji: "🏆", rarity: "lendario", category: "estudo", goal: 1000, xp: 1500,
    metric: (_, s) => s.questionsAnswered,
  },
  {
    id: "first_redacao", title: "Primeira redação", description: "Envie sua primeira redação para correção.",
    emoji: "✍️", rarity: "comum", category: "marco", goal: 1, xp: 50,
    metric: (_, s) => s.redacoesSent,
  },
  {
    id: "redacao10", title: "Redator dedicado", description: "Envie 10 redações.",
    emoji: "📝", rarity: "raro", category: "estudo", goal: 10, xp: 250,
    metric: (_, s) => s.redacoesSent,
  },
  {
    id: "first_simulado", title: "Primeiro simulado", description: "Complete seu primeiro simulado.",
    emoji: "📋", rarity: "comum", category: "marco", goal: 1, xp: 75,
    metric: (_, s) => s.simuladosCompleted,
  },
  {
    id: "simulado5", title: "Veterano de simulados", description: "Complete 5 simulados.",
    emoji: "🎖️", rarity: "raro", category: "estudo", goal: 5, xp: 300,
    metric: (_, s) => s.simuladosCompleted,
  },
  {
    id: "aulas20", title: "Estudante aplicado", description: "Assista a 20 aulas.",
    emoji: "🎓", rarity: "raro", category: "estudo", goal: 20, xp: 200,
    metric: (_, s) => s.aulasWatched,
  },
  {
    id: "reviews30", title: "Memória de elefante", description: "Conclua 30 revisões da curva do esquecimento.",
    emoji: "🐘", rarity: "epico", category: "estudo", goal: 30, xp: 400,
    metric: (_, s) => s.reviewsDone,
  },

  // --- STREAK ---
  {
    id: "streak3", title: "Aquecendo", description: "Estude 3 dias seguidos.",
    emoji: "🔥", rarity: "comum", category: "streak", goal: 3, xp: 100,
    metric: (p) => p?.streak ?? 0,
  },
  {
    id: "streak7", title: "Semana perfeita", description: "Estude 7 dias seguidos.",
    emoji: "⚡", rarity: "raro", category: "streak", goal: 7, xp: 250,
    metric: (p) => p?.streak ?? 0,
  },
  {
    id: "streak30", title: "Foco total", description: "Estude 30 dias seguidos.",
    emoji: "💎", rarity: "epico", category: "streak", goal: 30, xp: 750,
    metric: (p) => p?.streak ?? 0,
  },
  {
    id: "streak100", title: "Imortal", description: "Estude 100 dias seguidos.",
    emoji: "👑", rarity: "lendario", category: "streak", goal: 100, xp: 2500,
    metric: (p) => p?.streak ?? 0,
  },

  // --- MARCOS DE NÍVEL ---
  {
    id: "level5", title: "Aprendiz", description: "Alcance o nível 5.",
    emoji: "🌱", rarity: "comum", category: "marco", goal: 5, xp: 100,
    metric: (p) => p?.userLevel ?? 0,
  },
  {
    id: "level15", title: "Estrategista", description: "Alcance o nível 15.",
    emoji: "🚀", rarity: "raro", category: "marco", goal: 15, xp: 400,
    metric: (p) => p?.userLevel ?? 0,
  },
  {
    id: "level30", title: "Elite ENEM", description: "Alcance o nível 30.",
    emoji: "⭐", rarity: "epico", category: "marco", goal: 30, xp: 1000,
    metric: (p) => p?.userLevel ?? 0,
  },
  {
    id: "level50", title: "Mestre ENEM", description: "Alcance o nível máximo.",
    emoji: "🏛️", rarity: "lendario", category: "marco", goal: 50, xp: 3000,
    metric: (p) => p?.userLevel ?? 0,
  },

  // --- SOCIAL ---
  {
    id: "invite_friend", title: "Estudo em grupo", description: "Convide um amigo para a plataforma.",
    emoji: "🤝", rarity: "raro", category: "social", goal: 1, xp: 200,
    metric: () => 0,
  },
  {
    id: "top10", title: "Top 10 da semana", description: "Termine entre os 10 melhores no ranking semanal.",
    emoji: "🥇", rarity: "epico", category: "social", goal: 1, xp: 500,
    metric: () => 0,
  },
];

export interface AchievementProgress {
  def: AchievementDef;
  current: number;
  pct: number;
  unlocked: boolean;
  unlockedAt?: number;
}

export function computeProgress(plan: StudyPlan | null, stats: AchievementStats, unlocked: UnlockedRecord[]): AchievementProgress[] {
  const map = new Map(unlocked.map((u) => [u.id, u.unlockedAt]));
  return ACHIEVEMENTS.map((def) => {
    const current = Math.max(0, def.metric(plan, stats));
    const pct = Math.min(100, Math.round((current / def.goal) * 100));
    return {
      def,
      current,
      pct,
      unlocked: current >= def.goal || map.has(def.id),
      unlockedAt: map.get(def.id),
    };
  });
}

/** Returns newly unlocked achievements and persists them. */
export function reconcileUnlocks(plan: StudyPlan | null, stats: AchievementStats): AchievementDef[] {
  const unlocked = loadUnlocked();
  const known = new Set(unlocked.map((u) => u.id));
  const newly: AchievementDef[] = [];
  const now = Date.now();

  for (const def of ACHIEVEMENTS) {
    if (known.has(def.id)) continue;
    const current = def.metric(plan, stats);
    if (current >= def.goal) {
      unlocked.push({ id: def.id, unlockedAt: now });
      newly.push(def);
    }
  }

  if (newly.length > 0) saveUnlocked(unlocked);
  return newly;
}
