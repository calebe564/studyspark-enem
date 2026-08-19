import { useEffect, useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Flame, Trophy, AlertTriangle, Sparkles, Lock, CheckCircle2, Zap, Crown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useStudyPlan } from "@/hooks/useStudyPlan";
import { toast } from "sonner";

const STREAK_KEY = "bee-streak-v1";
const CLAIMED_KEY = "bee-streak-claimed-v1";

type StreakState = {
  count: number;
  lastDay: string;
  best: number;
};

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const yesterdayStr = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const MOTIVATIONAL = [
  "Você está construindo um hábito vencedor. Não pare hoje.",
  "Quem estuda todo dia, passa. Simples assim.",
  "Cada dia conta. O ENEM se aproxima - e você também.",
  "Disciplina supera motivação. E você está sendo disciplinado.",
  "Seu eu do futuro está agradecendo agora.",
  "Pequenos passos diários viram aprovação.",
  "Continue. Os aprovados são os que não param.",
];

type Milestone = {
  days: number;
  label: string;
  reward: string;
  xp: number;
  icon: typeof Flame;
  badge: string;
};

const MILESTONES: Milestone[] = [
  { days: 3, label: "Iniciante de Ferro", reward: "+150 XP", xp: 150, icon: Flame, badge: "🔥" },
  { days: 7, label: "Semana Perfeita", reward: "+500 XP + Badge", xp: 500, icon: Trophy, badge: "🥇" },
  { days: 30, label: "Mês de Aço", reward: "+2000 XP + Aula bônus", xp: 2000, icon: Sparkles, badge: "💎" },
  { days: 100, label: "Lendário", reward: "+10000 XP + Mentoria", xp: 10000, icon: Crown, badge: "👑" },
];

function loadClaimed(): number[] {
  try {
    const raw = localStorage.getItem(CLAIMED_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return [];
}
function saveClaimed(arr: number[]) {
  try { localStorage.setItem(CLAIMED_KEY, JSON.stringify(arr)); } catch {}
}

function loadState(): StreakState {
  try {
    const raw = localStorage.getItem(STREAK_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { count: 1, lastDay: todayStr(), best: 1 };
}

function saveState(s: StreakState) {
  try { localStorage.setItem(STREAK_KEY, JSON.stringify(s)); } catch {}
}

export function StreakCard() {
  const [state, setState] = useState<StreakState>(() => loadState());
  const [pulse, setPulse] = useState(false);
  const [claimed, setClaimed] = useState<number[]>(() => loadClaimed());
  const { addXp } = useStudyPlan();

  // Update streak based on date
  useEffect(() => {
    const today = todayStr();
    const yesterday = yesterdayStr();
    setState((prev) => {
      if (prev.lastDay === today) return prev;
      let next: StreakState;
      if (prev.lastDay === yesterday) {
        next = { count: prev.count + 1, lastDay: today, best: Math.max(prev.best, prev.count + 1) };
      } else {
        next = { count: 1, lastDay: today, best: prev.best };
      }
      saveState(next);
      setPulse(true);
      setTimeout(() => setPulse(false), 1500);
      return next;
    });
  }, []);

  // Auto-claim milestone rewards when reached
  useEffect(() => {
    const reached = MILESTONES.filter((m) => state.count >= m.days && !claimed.includes(m.days));
    if (reached.length === 0) return;

    const newClaimed = [...claimed];
    reached.forEach((m, i) => {
      newClaimed.push(m.days);
      addXp(m.xp);
      setTimeout(() => {
        toast.success(`${m.badge} ${m.label} desbloqueado!`, {
          description: `Você ganhou ${m.reward} por estudar ${m.days} dias seguidos.`,
          duration: 6000,
        });
      }, i * 800);
    });
    saveClaimed(newClaimed);
    setClaimed(newClaimed);
  }, [state.count, claimed, addXp]);

  const motivational = useMemo(() => {
    const i = new Date().getDate() % MOTIVATIONAL.length;
    return MOTIVATIONAL[i];
  }, []);

  // Hours left until midnight (approximate "about to lose" warning)
  const hoursLeft = useMemo(() => {
    const now = new Date();
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    return Math.max(0, Math.round((end.getTime() - now.getTime()) / 3600000));
  }, []);

  const aboutToLose = hoursLeft <= 4 && state.lastDay !== todayStr();

  const nextMilestone = MILESTONES.find((m) => m.days > state.count) ?? MILESTONES[MILESTONES.length - 1];
  const prevMilestone = [...MILESTONES].reverse().find((m) => m.days <= state.count);
  const baseDays = prevMilestone?.days ?? 0;
  const progressPct = Math.min(100, ((state.count - baseDays) / (nextMilestone.days - baseDays)) * 100);
  const daysToNext = Math.max(0, nextMilestone.days - state.count);

  return (
    <Card className="relative overflow-hidden border-2 border-orange-500/30 bg-gradient-to-br from-orange-500/5 via-amber-500/5 to-red-500/5">
      {/* Animated glow */}
      <div className="absolute -top-20 -right-20 w-64 h-64 rounded-full bg-orange-500/20 blur-3xl animate-pulse pointer-events-none" />
      <div className="absolute -bottom-24 -left-16 w-56 h-56 rounded-full bg-red-500/10 blur-3xl pointer-events-none" />

      <div className="relative p-6 space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className={cn(
              "relative w-16 h-16 rounded-2xl flex items-center justify-center",
              "bg-gradient-to-br from-orange-500 via-amber-500 to-red-500 shadow-lg shadow-orange-500/40",
              pulse && "animate-scale-in",
            )}>
              <Flame className="w-9 h-9 text-white drop-shadow" strokeWidth={2.5} />
              <span className="absolute inset-0 rounded-2xl bg-orange-400/40 animate-ping pointer-events-none" />
            </div>
            <div>
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-display font-bold bg-gradient-to-br from-orange-500 to-red-500 bg-clip-text text-transparent leading-none">
                  {state.count}
                </span>
                <span className="text-sm font-medium text-muted-foreground">
                  {state.count === 1 ? "dia" : "dias seguidos"}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">Recorde: {state.best} dias 🏆</p>
            </div>
          </div>
          <Badge className="bg-orange-500/15 text-orange-700 dark:text-orange-300 border border-orange-500/30 hover:bg-orange-500/20">
            🔥 Streak ativo
          </Badge>
        </div>

        {/* Motivational */}
        <div className="rounded-xl bg-background/50 backdrop-blur p-3 border border-border/50">
          <p className="text-sm font-medium leading-snug">{motivational}</p>
        </div>

        {/* About-to-lose warning */}
        {aboutToLose && (
          <div className="flex items-start gap-3 p-3 rounded-xl bg-destructive/10 border-2 border-destructive/30 animate-fade-in">
            <AlertTriangle className="w-5 h-5 text-destructive shrink-0 mt-0.5 animate-pulse" />
            <div className="text-sm">
              <p className="font-bold text-destructive">⚠️ Sua sequência vai quebrar!</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Faltam apenas <span className="font-semibold text-destructive">{hoursLeft}h</span> para perder seus {state.count} dias. Estude agora.
              </p>
            </div>
          </div>
        )}

        {/* Progress to next milestone */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-muted-foreground">
              Próxima recompensa: <span className="text-foreground font-semibold">{nextMilestone.label}</span>
            </span>
            <span className="text-xs font-bold text-orange-600">{daysToNext} {daysToNext === 1 ? "dia" : "dias"}</span>
          </div>
          <div className="h-2.5 rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-orange-500 via-amber-500 to-red-500 transition-all duration-700 shadow-glow"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Milestones grid */}
        <div className="grid grid-cols-4 gap-2">
          {MILESTONES.map((m) => {
            const unlocked = state.count >= m.days;
            const isNext = m.days === nextMilestone.days && !unlocked;
            const Icon = m.icon;
            return (
              <div
                key={m.days}
                className={cn(
                  "relative rounded-xl border-2 p-2.5 text-center transition-all",
                  unlocked && "bg-gradient-to-br from-orange-500/15 to-red-500/15 border-orange-500/50",
                  isNext && "border-orange-500 border-dashed animate-pulse",
                  !unlocked && !isNext && "border-border/50 opacity-60",
                )}
                title={m.reward}
              >
                <div className="flex justify-center mb-1">
                  {unlocked ? (
                    <CheckCircle2 className="w-4 h-4 text-orange-600" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 text-muted-foreground" />
                  )}
                </div>
                <Icon className={cn("w-5 h-5 mx-auto mb-1", unlocked ? "text-orange-600" : "text-muted-foreground")} />
                <div className="text-sm font-bold">{m.days}d</div>
                <div className="text-[9px] text-muted-foreground leading-tight">{m.reward}</div>
              </div>
            );
          })}
        </div>
      </div>
    </Card>
  );
}
