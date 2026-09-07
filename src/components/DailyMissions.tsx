import { useEffect, useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  PlayCircle, FileQuestion, RefreshCw, PenLine, ClipboardList,
  Coins, Zap, CheckCircle2, Sparkles, Target,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useStudyPlan } from "@/hooks/useStudyPlan";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { awardXp } from "@/lib/xp.functions";
import { awardXpResilient } from "@/lib/offline-actions";

const MISSIONS_KEY = "bee-daily-missions-v1";
const COINS_KEY = "bee-coins-v1";

type MissionType = "aula" | "questoes" | "revisao" | "redacao" | "simulado";

type Mission = {
  id: string;
  type: MissionType;
  title: string;
  subtitle: string;
  duration: number;
  xp: number;
  coins: number;
  done: boolean;
};

const TYPE_META: Record<MissionType, { label: string; icon: typeof PlayCircle; color: string; gradient: string }> = {
  aula: { label: "Aula", icon: PlayCircle, color: "text-blue-600", gradient: "from-blue-500 to-cyan-500" },
  questoes: { label: "Questões", icon: FileQuestion, color: "text-purple-600", gradient: "from-purple-500 to-fuchsia-500" },
  revisao: { label: "Revisão", icon: RefreshCw, color: "text-emerald-600", gradient: "from-emerald-500 to-teal-500" },
  redacao: { label: "Redação", icon: PenLine, color: "text-pink-600", gradient: "from-pink-500 to-rose-500" },
  simulado: { label: "Simulado", icon: ClipboardList, color: "text-orange-600", gradient: "from-orange-500 to-red-500" },
};

const MISSION_POOL: Omit<Mission, "id" | "done">[] = [
  { type: "aula", title: "Assistir aula do dia", subtitle: "Matemática - Funções", duration: 18, xp: 80, coins: 15 },
  { type: "questoes", title: "Resolver 10 questões", subtitle: "ENEM - mistas", duration: 20, xp: 100, coins: 20 },
  { type: "revisao", title: "Revisar matéria", subtitle: "Linguagens - figuras", duration: 10, xp: 50, coins: 10 },
  { type: "redacao", title: "Escrever introdução", subtitle: "Tema atual ENEM", duration: 25, xp: 150, coins: 30 },
  { type: "simulado", title: "Simulado relâmpago", subtitle: "15 questões cronometradas", duration: 30, xp: 200, coins: 40 },
];

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function loadMissions(): { day: string; missions: Mission[] } {
  try {
    const raw = localStorage.getItem(MISSIONS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.day === todayKey()) return parsed;
    }
  } catch {}
  const missions: Mission[] = MISSION_POOL.map((m, i) => ({ ...m, id: `m-${i}-${todayKey()}`, done: false }));
  return { day: todayKey(), missions };
}

function saveMissions(data: { day: string; missions: Mission[] }) {
  try { localStorage.setItem(MISSIONS_KEY, JSON.stringify(data)); } catch {}
}

function loadCoins(): number {
  try { return parseInt(localStorage.getItem(COINS_KEY) || "0", 10) || 0; } catch { return 0; }
}
function saveCoins(n: number) {
  try { localStorage.setItem(COINS_KEY, String(n)); } catch {}
}

export function DailyMissions() {
  const [data, setData] = useState(() => loadMissions());
  const [coins, setCoins] = useState(() => loadCoins());
  const [completing, setCompleting] = useState<string | null>(null);
  const [coinPulse, setCoinPulse] = useState(false);
  const { addXp } = useStudyPlan();
  const award = useServerFn(awardXp);

  useEffect(() => { saveMissions(data); }, [data]);
  useEffect(() => { saveCoins(coins); }, [coins]);

  const totalXp = useMemo(() => data.missions.reduce((s, m) => s + m.xp, 0), [data.missions]);
  const earnedXp = useMemo(() => data.missions.filter((m) => m.done).reduce((s, m) => s + m.xp, 0), [data.missions]);
  const doneCount = data.missions.filter((m) => m.done).length;
  const total = data.missions.length;
  const progressPct = (doneCount / total) * 100;
  const allDone = doneCount === total;

  const handleComplete = (m: Mission) => {
    if (m.done || completing) return;
    setCompleting(m.id);
    setTimeout(() => {
      setData((prev) => ({
        ...prev,
        missions: prev.missions.map((x) => (x.id === m.id ? { ...x, done: true } : x)),
      }));
      setCoins((c) => c + m.coins);
      setCoinPulse(true);
      setTimeout(() => setCoinPulse(false), 1000);
      // Só creditamos XP na tela depois que o servidor confirma — evita
      // mostrar XP que não foi salvo (evento repetido ou teto diário).
      void awardXpResilient(award, { source: "mission", xp: m.xp, ref: m.id })
        .then((res) => {
          if (res.saved) {
            addXp(m.xp);
            toast.success(`Missão concluída! 🎯`, {
              description: `+${m.xp} XP e +${m.coins} moedas adicionados.`,
              duration: 3500,
            });
          } else {
            toast.info("Missão concluída! 🎯", {
              description:
                res.reason === "daily_limit"
                  ? `Você atingiu o limite de XP de missões por hoje — ganhou +${m.coins} moedas.`
                  : `Esta missão já tinha XP registrado hoje — ganhou +${m.coins} moedas.`,
              duration: 4000,
            });
          }
        })
        .catch(() => {
          addXp(m.xp);
          toast.success(`Missão concluída! 🎯`, {
            description: `+${m.xp} XP e +${m.coins} moedas adicionados.`,
            duration: 3500,
          });
        });
      setCompleting(null);

      // Bonus on completing all
      const willBeDone = data.missions.filter((x) => x.done || x.id === m.id).length;
      if (willBeDone === total) {
        setTimeout(() => {
          setCoins((c) => c + 50);
          void awardXpResilient(award, { source: "streak", xp: 300, ref: `all-missions-${data.day}` })
            .then((res) => {
              if (res.saved) addXp(300);
              toast.success("🏆 Todas as missões do dia concluídas!", {
                description: res.saved
                  ? "Bônus diário: +300 XP e +50 moedas."
                  : "Bônus diário: +50 moedas (o XP de bônus de hoje já foi creditado).",
                duration: 5000,
              });
            })
            .catch(() => {
              addXp(300);
              toast.success("🏆 Todas as missões do dia concluídas!", {
                description: "Bônus diário: +300 XP e +50 moedas.",
                duration: 5000,
              });
            });
        }, 600);
      }
    }, 400);
  };

  return (
    <Card className="relative overflow-hidden border-2">
      {/* Decorative glow */}
      <div className="absolute -top-24 -right-24 w-64 h-64 rounded-full bg-primary/10 blur-3xl pointer-events-none" />

      <div className="relative p-6 space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <h3 className="font-bold text-lg flex items-center gap-2">
              <Target className="w-5 h-5 text-primary" />
              Missões diárias
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">Complete tudo para ganhar bônus 🏆</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="gap-1.5 px-3 py-1.5 border-amber-500/40 bg-amber-500/10">
              <Coins className={cn("w-4 h-4 text-amber-600 transition-transform", coinPulse && "animate-bounce")} />
              <span className="font-bold text-amber-700 dark:text-amber-300">{coins}</span>
            </Badge>
            <Badge variant="outline" className="gap-1.5 px-3 py-1.5 border-primary/40 bg-primary/10">
              <Zap className="w-4 h-4 text-primary" />
              <span className="font-bold">{earnedXp}<span className="opacity-60">/{totalXp}</span></span>
            </Badge>
          </div>
        </div>

        {/* Progress */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-muted-foreground">
              Progresso de hoje
            </span>
            <span className="text-xs font-bold">{doneCount}/{total} · {Math.round(progressPct)}%</span>
          </div>
          <div className="h-3 rounded-full bg-muted overflow-hidden relative">
            <div
              className="h-full rounded-full bg-gradient-to-r from-primary via-fuchsia-500 to-orange-500 transition-all duration-700"
              style={{ width: `${progressPct}%` }}
            />
            {progressPct > 0 && progressPct < 100 && (
              <div className="absolute inset-0 bg-white/20 animate-pulse pointer-events-none" />
            )}
          </div>
          {allDone && (
            <div className="mt-3 flex items-center justify-center gap-2 p-2.5 rounded-lg bg-gradient-to-r from-primary/15 via-fuchsia-500/15 to-orange-500/15 border border-primary/30 animate-fade-in">
              <Sparkles className="w-4 h-4 text-primary animate-pulse" />
              <span className="text-sm font-bold">Dia completo! Volte amanhã 🚀</span>
            </div>
          )}
        </div>

        {/* Mission list */}
        <div className="space-y-2.5">
          {data.missions.map((m) => {
            const meta = TYPE_META[m.type];
            const Icon = meta.icon;
            const isCompleting = completing === m.id;

            return (
              <div
                key={m.id}
                className={cn(
                  "group relative rounded-xl border-2 p-3.5 transition-all overflow-hidden",
                  m.done
                    ? "bg-success/5 border-success/30"
                    : "border-border hover:border-primary/40 hover:shadow-card",
                  isCompleting && "scale-[1.02]",
                )}
              >
                {/* Side accent */}
                <div className={cn(
                  "absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b",
                  meta.gradient,
                  m.done && "opacity-30",
                )} />

                <div className="flex items-center gap-3 pl-2">
                  {/* Icon */}
                  <div className={cn(
                    "shrink-0 w-11 h-11 rounded-xl flex items-center justify-center transition-all",
                    m.done
                      ? "bg-success/15"
                      : `bg-gradient-to-br ${meta.gradient} shadow-md`,
                  )}>
                    {m.done ? (
                      <CheckCircle2 className="w-5 h-5 text-success" />
                    ) : (
                      <Icon className="w-5 h-5 text-white" />
                    )}
                  </div>

                  {/* Body */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4 font-semibold">
                        {meta.label}
                      </Badge>
                      <span className="text-[10px] text-muted-foreground">{m.duration} min</span>
                    </div>
                    <div className={cn("font-semibold text-sm leading-tight", m.done && "line-through opacity-60")}>
                      {m.title}
                    </div>
                    <div className="text-xs text-muted-foreground truncate">{m.subtitle}</div>

                    {/* Rewards */}
                    <div className="flex items-center gap-3 mt-1.5">
                      <span className="flex items-center gap-1 text-xs font-bold text-primary">
                        <Zap className="w-3 h-3" /> +{m.xp}
                      </span>
                      <span className="flex items-center gap-1 text-xs font-bold text-amber-600">
                        <Coins className="w-3 h-3" /> +{m.coins}
                      </span>
                    </div>
                  </div>

                  {/* Action */}
                  <div className="shrink-0">
                    {m.done ? (
                      <span className="text-xs font-bold text-success flex items-center gap-1 px-2">
                        ✓ Concluída
                      </span>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() => handleComplete(m)}
                        disabled={isCompleting}
                        className={cn(
                          "bg-gradient-to-r shadow-md transition-all",
                          meta.gradient,
                          "hover:scale-105 hover:shadow-lg text-white border-0",
                          isCompleting && "animate-pulse",
                        )}
                      >
                        {isCompleting ? "..." : "Concluir"}
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Card>
  );
}
