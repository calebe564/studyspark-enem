import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Trophy, Lock, Sparkles, X, Zap } from "lucide-react";
import { toast } from "sonner";
import { useStudyPlan } from "@/hooks/useStudyPlan";
import {
  ACHIEVEMENTS, RARITY_META, computeProgress, loadStats, loadUnlocked,
  reconcileUnlocks, type AchievementProgress, type Rarity,
} from "@/lib/achievements";

export const Route = createFileRoute("/conquistas")({
  head: () => ({
    meta: [
      { title: "Conquistas — Bom Estudo Enem" },
      { name: "description", content: "Colecione badges e conquistas pelo seu progresso nos estudos." },
    ],
  }),
  component: AchievementsPage,
});

type Filter = "todas" | "estudo" | "streak" | "marco" | "social" | "desbloqueadas";

function AchievementsPage() {
  const { plan, addXp } = useStudyPlan();
  const [stats] = useState(() => loadStats());
  const [unlocked, setUnlocked] = useState(() => loadUnlocked());
  const [filter, setFilter] = useState<Filter>("todas");
  const [reveal, setReveal] = useState<AchievementProgress | null>(null);
  const [selected, setSelected] = useState<AchievementProgress | null>(null);

  // reconcile + reward newly unlocked
  useEffect(() => {
    const newly = reconcileUnlocks(plan, stats);
    if (newly.length > 0) {
      newly.forEach((d) => {
        addXp(d.xp);
        toast.success(`🏆 Conquista desbloqueada: ${d.title}`, {
          description: `+${d.xp} XP · raridade ${RARITY_META[d.rarity].label}`,
        });
      });
      setUnlocked(loadUnlocked());
      // show reveal animation for the first one
      const first = computeProgress(plan, stats, loadUnlocked()).find((p) => p.def.id === newly[0].id);
      if (first) setReveal(first);
    }
  }, [plan, stats, addXp]);

  const progress = useMemo(
    () => computeProgress(plan, stats, unlocked),
    [plan, stats, unlocked]
  );

  const filtered = useMemo(() => {
    if (filter === "todas") return progress;
    if (filter === "desbloqueadas") return progress.filter((p) => p.unlocked);
    return progress.filter((p) => p.def.category === filter);
  }, [progress, filter]);

  const totalUnlocked = progress.filter((p) => p.unlocked).length;
  const totalXpEarned = progress.filter((p) => p.unlocked).reduce((s, p) => s + p.def.xp, 0);
  const rarityCounts = (["comum", "raro", "epico", "lendario"] as Rarity[]).map((r) => ({
    r,
    n: progress.filter((p) => p.unlocked && p.def.rarity === r).length,
    total: progress.filter((p) => p.def.rarity === r).length,
  }));

  return (
    <div className="min-h-screen bg-muted/20">
      <Navbar />

      {/* HERO */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 md:pt-10">
        <Card className="p-6 md:p-8 bg-gradient-cta text-white shadow-glow relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-glow opacity-40" />
          <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-white/10 blur-3xl" />
          <div className="relative grid md:grid-cols-[1fr_auto] gap-6 items-center">
            <div>
              <Badge className="bg-white/20 text-white border-white/30 backdrop-blur mb-3">
                <Trophy className="w-3 h-3 mr-1" /> CONQUISTAS
              </Badge>
              <h1 className="text-3xl md:text-5xl font-display font-bold mb-2">Sua coleção</h1>
              <p className="opacity-90 max-w-xl">
                Cada badge é a prova do seu esforço. Desbloqueie raridades épicas e lendárias.
              </p>
              <div className="flex flex-wrap gap-3 mt-5">
                {rarityCounts.map(({ r, n, total }) => (
                  <div key={r} className="bg-white/15 backdrop-blur rounded-xl px-3 py-2 text-xs">
                    <div className="opacity-80">{RARITY_META[r].label}</div>
                    <div className="font-bold text-base">{n}<span className="opacity-70 text-xs">/{total}</span></div>
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-white/15 backdrop-blur rounded-2xl p-5 min-w-[220px]">
              <div className="text-xs opacity-80 mb-1">Desbloqueadas</div>
              <div className="flex items-baseline gap-2">
                <span className="text-5xl font-bold">{totalUnlocked}</span>
                <span className="text-sm opacity-80">de {ACHIEVEMENTS.length}</span>
              </div>
              <div className="h-2 bg-white/20 rounded-full mt-3 overflow-hidden">
                <div className="h-full bg-white rounded-full transition-all" style={{ width: `${(totalUnlocked / ACHIEVEMENTS.length) * 100}%` }} />
              </div>
              <div className="flex items-center gap-1 text-xs opacity-90 mt-2">
                <Zap className="w-3 h-3" /> +{totalXpEarned.toLocaleString("pt-BR")} XP em conquistas
              </div>
            </div>
          </div>
        </Card>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-8 space-y-5">
        <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
          <TabsList className="grid grid-cols-3 sm:grid-cols-6 w-full">
            <TabsTrigger value="todas">Todas</TabsTrigger>
            <TabsTrigger value="desbloqueadas">Minhas</TabsTrigger>
            <TabsTrigger value="estudo">Estudo</TabsTrigger>
            <TabsTrigger value="streak">Streak</TabsTrigger>
            <TabsTrigger value="marco">Marcos</TabsTrigger>
            <TabsTrigger value="social">Social</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 md:gap-4">
          {filtered.map((p) => (
            <BadgeCard key={p.def.id} item={p} onClick={() => setSelected(p)} />
          ))}
        </div>

        {filtered.length === 0 && (
          <Card className="p-10 text-center">
            <Trophy className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">Nenhuma conquista nessa categoria ainda.</p>
          </Card>
        )}
      </section>

      {/* DETAIL MODAL */}
      {selected && <DetailModal item={selected} onClose={() => setSelected(null)} />}

      {/* UNLOCK REVEAL */}
      {reveal && <UnlockReveal item={reveal} onClose={() => setReveal(null)} />}

      <Footer />
    </div>
  );
}

function BadgeCard({ item, onClick }: { item: AchievementProgress; onClick: () => void }) {
  const r = RARITY_META[item.def.rarity];
  const locked = !item.unlocked;
  return (
    <button
      onClick={onClick}
      className={`group relative aspect-[3/4] rounded-2xl border bg-card p-3 md:p-4 flex flex-col items-center justify-between text-center transition-all hover:-translate-y-1 hover:shadow-xl ${
        locked ? "opacity-70 grayscale-[40%]" : `${r.border} ${r.glow}`
      }`}
    >
      {/* rarity ribbon */}
      <Badge variant="outline" className={`absolute top-2 right-2 text-[9px] px-1.5 py-0 ${r.badgeBg}`}>
        {r.label}
      </Badge>
      {locked && (
        <div className="absolute top-2 left-2 w-6 h-6 rounded-full bg-background/80 backdrop-blur flex items-center justify-center">
          <Lock className="w-3 h-3 text-muted-foreground" />
        </div>
      )}

      <div className="flex-1 flex items-center justify-center w-full">
        <div className={`relative w-16 h-16 md:w-20 md:h-20 rounded-2xl bg-gradient-to-br ${r.gradient} flex items-center justify-center shadow-lg ${item.unlocked ? "group-hover:scale-110 group-hover:rotate-3" : ""} transition-transform duration-300`}>
          <span className="text-3xl md:text-4xl drop-shadow-lg">{item.def.emoji}</span>
          {item.unlocked && (
            <Sparkles className="absolute -top-1.5 -right-1.5 w-4 h-4 text-amber-300 fill-amber-300 animate-pulse" />
          )}
        </div>
      </div>

      <div className="w-full">
        <div className="font-semibold text-xs md:text-sm leading-tight line-clamp-2 mb-1">{item.def.title}</div>
        {!item.unlocked ? (
          <>
            <div className="h-1 bg-muted rounded-full overflow-hidden">
              <div className={`h-full bg-gradient-to-r ${r.gradient} transition-all`} style={{ width: `${item.pct}%` }} />
            </div>
            <div className="text-[10px] text-muted-foreground mt-1">
              {item.current}/{item.def.goal}
            </div>
          </>
        ) : (
          <div className={`text-[10px] font-medium ${r.text} flex items-center justify-center gap-1`}>
            <Sparkles className="w-2.5 h-2.5" /> Desbloqueada
          </div>
        )}
      </div>
    </button>
  );
}

function DetailModal({ item, onClose }: { item: AchievementProgress; onClose: () => void }) {
  const r = RARITY_META[item.def.rarity];
  return (
    <div
      className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <Card
        className={`relative max-w-md w-full p-6 md:p-8 ${r.border} ${r.glow} animate-in zoom-in-95 duration-200`}
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={onClose} className="absolute top-3 right-3 w-8 h-8 rounded-full hover:bg-muted flex items-center justify-center">
          <X className="w-4 h-4" />
        </button>

        <div className="flex flex-col items-center text-center">
          <div className={`relative w-28 h-28 rounded-3xl bg-gradient-to-br ${r.gradient} flex items-center justify-center shadow-2xl mb-4 ${item.unlocked ? "" : "grayscale-[60%] opacity-70"}`}>
            <span className="text-6xl drop-shadow-lg">{item.def.emoji}</span>
            {item.unlocked && (
              <Sparkles className="absolute -top-2 -right-2 w-6 h-6 text-amber-300 fill-amber-300 animate-pulse" />
            )}
          </div>
          <Badge variant="outline" className={`mb-2 ${r.badgeBg}`}>
            {r.label}
          </Badge>
          <h2 className="text-2xl font-display font-bold mb-2">{item.def.title}</h2>
          <p className="text-sm text-muted-foreground mb-5">{item.def.description}</p>

          {!item.unlocked ? (
            <div className="w-full">
              <div className="flex justify-between text-xs text-muted-foreground mb-1">
                <span>Progresso</span>
                <span>{item.current}/{item.def.goal}</span>
              </div>
              <div className="h-2 bg-muted rounded-full overflow-hidden">
                <div className={`h-full bg-gradient-to-r ${r.gradient} transition-all`} style={{ width: `${item.pct}%` }} />
              </div>
            </div>
          ) : (
            <div className={`text-sm font-medium ${r.text}`}>
              ✨ Desbloqueada{item.unlockedAt ? ` em ${new Date(item.unlockedAt).toLocaleDateString("pt-BR")}` : ""}
            </div>
          )}

          <div className="flex items-center gap-2 mt-4 text-xs text-muted-foreground">
            <Zap className="w-3.5 h-3.5 text-warning" /> Recompensa: <b>+{item.def.xp} XP</b>
          </div>
        </div>
      </Card>
    </div>
  );
}

function UnlockReveal({ item, onClose }: { item: AchievementProgress; onClose: () => void }) {
  const r = RARITY_META[item.def.rarity];
  return (
    <div
      className="fixed inset-0 z-[60] bg-background/90 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-300"
      onClick={onClose}
    >
      {/* radiating rays */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className={`w-[600px] h-[600px] rounded-full bg-gradient-to-br ${r.gradient} opacity-20 blur-3xl animate-pulse`} />
      </div>
      <div className="relative text-center animate-in zoom-in-50 duration-500">
        <div className="text-xs uppercase tracking-[0.3em] opacity-70 mb-3">Conquista desbloqueada</div>
        <div className={`relative mx-auto w-40 h-40 rounded-3xl bg-gradient-to-br ${r.gradient} flex items-center justify-center shadow-2xl ${r.glow} mb-5 animate-bounce`}>
          <span className="text-7xl drop-shadow-lg">{item.def.emoji}</span>
          <Sparkles className="absolute -top-3 -right-3 w-8 h-8 text-amber-300 fill-amber-300 animate-pulse" />
          <Sparkles className="absolute -bottom-3 -left-3 w-6 h-6 text-amber-300 fill-amber-300 animate-pulse" />
        </div>
        <Badge variant="outline" className={`mb-2 ${r.badgeBg}`}>{r.label}</Badge>
        <h2 className="text-3xl font-display font-bold mb-2">{item.def.title}</h2>
        <p className="text-sm text-muted-foreground max-w-sm mx-auto mb-4">{item.def.description}</p>
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-warning/15 text-warning text-sm font-semibold">
          <Zap className="w-4 h-4" /> +{item.def.xp} XP
        </div>
        <div className="mt-6 text-xs text-muted-foreground">Toque para fechar</div>
      </div>
    </div>
  );
}
