import { AREAS, type AreaKey, type StudyPlan } from "@/lib/studyPlan";

export const REVIEW_KEY = "be:reviews:v1";
export const REVIEW_NOTIF_KEY = "be:reviews:lastnotif";

// Spaced repetition intervals (days) — 24h, 7d, 30d, then graduated
export const INTERVALS = [1, 7, 30, 90] as const;

export type ReviewStage = 0 | 1 | 2 | 3 | 4; // 0 = nunca revisado; 4 = dominado

export interface ReviewItem {
  id: string;
  area: AreaKey;
  topic: string;
  createdAt: number;
  lastReviewedAt: number | null;
  nextReviewAt: number; // timestamp
  stage: ReviewStage;
  weakness: number; // 0-100 (menor = mais fraco/prioridade)
}

const TOPIC_BANK: Record<AreaKey, string[]> = {
  matematica: [
    "Funções do 1º grau",
    "Porcentagem e juros",
    "Geometria plana",
    "Probabilidade",
    "Estatística básica",
    "Razão e proporção",
  ],
  linguagens: [
    "Interpretação de texto",
    "Figuras de linguagem",
    "Coesão e coerência",
    "Funções da linguagem",
    "Redação — argumentação",
    "Variação linguística",
  ],
  humanas: [
    "Brasil República",
    "Geopolítica mundial",
    "Filosofia clássica",
    "Sociologia — movimentos",
    "Atualidades ENEM",
    "Cartografia",
  ],
  natureza: [
    "Mecânica — cinemática",
    "Eletromagnetismo",
    "Química orgânica",
    "Genética mendeliana",
    "Ecologia",
    "Termodinâmica",
  ],
};

const DAY = 24 * 60 * 60 * 1000;

export function loadReviews(): ReviewItem[] {
  try {
    const raw = localStorage.getItem(REVIEW_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as ReviewItem[];
  } catch {
    return [];
  }
}

export function saveReviews(items: ReviewItem[]) {
  try {
    localStorage.setItem(REVIEW_KEY, JSON.stringify(items));
  } catch {}
}

/** Generate a review queue from the user's diagnostic plan, prioritizing weak areas. */
export function generateReviewsFromPlan(plan: StudyPlan): ReviewItem[] {
  const now = Date.now();
  const items: ReviewItem[] = [];

  // sort areas by weakness ascending (weakest first)
  const ordered = [...plan.scores].sort((a, b) => a.score - b.score);

  ordered.forEach((s, areaIdx) => {
    const topics = TOPIC_BANK[s.key];
    // weaker area = more topics scheduled & sooner
    const count = s.score < 50 ? 4 : s.score < 75 ? 3 : 2;
    topics.slice(0, count).forEach((topic, i) => {
      // stagger the schedule across the next few days based on weakness
      const offsetDays = areaIdx * 0.5 + i * 0.5;
      items.push({
        id: `${s.key}-${i}-${now}`,
        area: s.key,
        topic,
        createdAt: now,
        lastReviewedAt: null,
        nextReviewAt: now + Math.floor(offsetDays * DAY),
        stage: 0,
        weakness: Math.round(s.score),
      });
    });
  });

  return items;
}

export function ensureReviews(plan: StudyPlan | null): ReviewItem[] {
  const existing = loadReviews();
  if (existing.length > 0 || !plan) return existing;
  const generated = generateReviewsFromPlan(plan);
  saveReviews(generated);
  return generated;
}

export function markReviewed(id: string, success: boolean): ReviewItem[] {
  const items = loadReviews();
  const next = items.map((it) => {
    if (it.id !== id) return it;
    const now = Date.now();
    const newStage = success
      ? (Math.min(4, it.stage + 1) as ReviewStage)
      : (Math.max(0, it.stage - 1) as ReviewStage);
    const intervalDays = INTERVALS[Math.min(newStage, INTERVALS.length - 1)] ?? 90;
    return {
      ...it,
      lastReviewedAt: now,
      nextReviewAt: now + intervalDays * DAY,
      stage: newStage,
    };
  });
  saveReviews(next);
  return next;
}

export function snoozeReview(id: string, days: number): ReviewItem[] {
  const items = loadReviews();
  const next = items.map((it) =>
    it.id === id ? { ...it, nextReviewAt: Date.now() + days * DAY } : it
  );
  saveReviews(next);
  return next;
}

export interface ReviewBucket {
  overdue: ReviewItem[];
  today: ReviewItem[];
  upcoming: ReviewItem[];
  done: ReviewItem[];
}

export function bucketReviews(items: ReviewItem[]): ReviewBucket {
  const now = Date.now();
  const startOfTomorrow = new Date();
  startOfTomorrow.setHours(0, 0, 0, 0);
  startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);
  const endOfToday = startOfTomorrow.getTime();

  const overdue: ReviewItem[] = [];
  const today: ReviewItem[] = [];
  const upcoming: ReviewItem[] = [];
  const done: ReviewItem[] = [];

  for (const it of items) {
    if (it.stage >= 4) {
      done.push(it);
    } else if (it.nextReviewAt < now - 60_000) {
      overdue.push(it);
    } else if (it.nextReviewAt < endOfToday) {
      today.push(it);
    } else {
      upcoming.push(it);
    }
  }

  // priority: weakest first, then earliest due
  const byPriority = (a: ReviewItem, b: ReviewItem) =>
    a.weakness - b.weakness || a.nextReviewAt - b.nextReviewAt;
  overdue.sort(byPriority);
  today.sort(byPriority);
  upcoming.sort((a, b) => a.nextReviewAt - b.nextReviewAt);

  return { overdue, today, upcoming, done };
}

export function priorityLabel(weakness: number): { label: string; tone: "high" | "mid" | "low" } {
  if (weakness < 50) return { label: "Alta prioridade", tone: "high" };
  if (weakness < 75) return { label: "Média prioridade", tone: "mid" };
  return { label: "Manutenção", tone: "low" };
}

export function areaInfo(key: AreaKey) {
  return AREAS.find((a) => a.key === key)!;
}

export function formatRelative(ts: number): string {
  const diff = ts - Date.now();
  const absDays = Math.round(diff / DAY);
  if (Math.abs(diff) < 60 * 60 * 1000) {
    const mins = Math.round(diff / 60000);
    if (mins <= 0) return "agora";
    return `em ${mins}min`;
  }
  if (absDays === 0) return "hoje";
  if (absDays === 1) return "amanhã";
  if (absDays === -1) return "ontem";
  if (absDays < 0) return `há ${Math.abs(absDays)}d`;
  return `em ${absDays}d`;
}

export function intervalLabel(stage: ReviewStage): string {
  const days = INTERVALS[Math.min(stage, INTERVALS.length - 1)] ?? 90;
  if (days === 1) return "+24h";
  if (days < 30) return `+${days}d`;
  if (days === 30) return "+30d";
  return `+${days}d`;
}
