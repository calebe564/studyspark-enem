import { useEffect, useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Zap, ChevronRight, Lock, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useStudyPlan } from "@/hooks/useStudyPlan";
import { TIERS, tierForLevel, nextTier, XP_PER_LEVEL } from "@/lib/levels";
import { toast } from "sonner";

const LEVEL_KEY = "bee-last-level-v1";

export function XpLevelCard() {
  const { plan } = useStudyPlan();
  const [animatedPct, setAnimatedPct] = useState(0);
  const [levelUp, setLevelUp] = useState(false);
  const lastLevelRef = useRef<number | null>(null);

  const xp = plan?.xp ?? 0;
  const level = plan?.userLevel ?? 1;
  const xpInLevel = xp % XP_PER_LEVEL;
  const xpToNext = XP_PER_LEVEL - xpInLevel;
  const pct = (xpInLevel / XP_PER_LEVEL) * 100;

  const tier = tierForLevel(level);
  const upcoming = nextTier(level);
  const TierIcon = tier.icon;

  // Animate progress bar fill
  useEffect(() => {
    const t = setTimeout(() => setAnimatedPct(pct), 100);
    return () => clearTimeout(t);
  }, [pct]);

  // Detect level up
  useEffect(() => {
    if (!plan) return;
    let stored: number | null = null;
    try {
      const raw = localStorage.getItem(LEVEL_KEY);
      stored = raw ? parseInt(raw, 10) : null;
    } catch {}
    if (lastLevelRef.current === null) {
      lastLevelRef.current = stored ?? level;
      if (stored === null) {
        try { localStorage.setItem(LEVEL_KEY, String(level)); } catch {}
      }
      return;
    }
    if (level > lastLevelRef.current) {
      const newTier = tierForLevel(level);
      const oldTier = tierForLevel(lastLevelRef.current);
      const tierChanged = newTier.key !== oldTier.key;

      setLevelUp(true);
      setTimeout(() => setLevelUp(false), 3000);

      toast.success(`⚡ Nível ${level} alcançado!`, {
        description: tierChanged
          ? `Você agora é ${newTier.badge} ${newTier.name}! ${newTier.perk}`
          : `Continue assim - faltam ${TIERS[TIERS.findIndex(t => t.key === newTier.key) + 1]?.minLevel ? TIERS[TIERS.findIndex(t => t.key === newTier.key) + 1].minLevel - level : 0} níveis para a próxima patente.`,
        duration: 6000,
      });

      try { localStorage.setItem(LEVEL_KEY, String(level)); } catch {}
    }
    lastLevelRef.current = level;
  }, [level, plan]);

  if (!plan) return null;

  return (
    <Card
      className={cn(
        "relative overflow-hidden border-2 transition-all",
        levelUp ? "border-amber-400 shadow-2xl scale-[1.01]" : "border-border",
      )}
      role="region"
      aria-live="polite"
      aria-label={`Patente ${tier.name}, nível ${level}. ${xpInLevel} de ${XP_PER_LEVEL} XP no nível atual, ${xpToNext} XP até o nível ${level + 1}. Total: ${xp.toLocaleString("pt-BR")} XP.`}
    >
      {/* Animated background glow per tier */}
      <div className={cn(
        "absolute -top-32 -right-32 w-80 h-80 rounded-full blur-3xl pointer-events-none transition-opacity",
        `bg-gradient-to-br ${tier.gradient}`,
        levelUp ? "opacity-50 animate-pulse" : "opacity-20",
      )} aria-hidden="true" />
      <div className={cn(
        "absolute -bottom-24 -left-24 w-64 h-64 rounded-full blur-3xl pointer-events-none opacity-15",
        `bg-gradient-to-br ${tier.gradient}`,
      )} />

      {/* Level up burst */}
      {levelUp && (
        <div className="absolute inset-0 pointer-events-none z-10 flex items-center justify-center">
          <div className="text-7xl animate-bounce">{tier.badge}</div>
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-pulse" />
        </div>
      )}

      <div className="relative p-6 space-y-5">
        {/* Header */}
        <div className="flex items-center gap-4">
          <div className={cn(
            "relative w-16 h-16 rounded-2xl flex items-center justify-center shadow-lg",
            `bg-gradient-to-br ${tier.gradient}`,
            tier.glow,
          )}>
            <TierIcon className="w-8 h-8 text-white drop-shadow" strokeWidth={2.5} />
            <span className="absolute -top-1 -right-1 text-2xl">{tier.badge}</span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-0.5">
              Patente atual
            </div>
            <div className="flex items-baseline gap-2 flex-wrap">
              <h3 className={cn(
                "text-2xl font-display font-bold bg-gradient-to-br bg-clip-text text-transparent leading-tight",
                tier.gradient,
              )}>
                {tier.name}
              </h3>
              <Badge variant="outline" className="text-xs font-bold">Nv {level}</Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-1 truncate">✨ {tier.perk}</p>
          </div>
        </div>

        {/* XP Progress */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-primary" />
              <span className="font-bold">{xpInLevel}</span>
              <span className="text-muted-foreground">/ {XP_PER_LEVEL} XP</span>
            </span>
            <span className="text-xs font-bold text-primary">
              Nv {level + 1} em {xpToNext} XP
            </span>
          </div>
          <div
            className="relative h-4 rounded-full bg-muted overflow-hidden"
            role="progressbar"
            aria-valuenow={Math.round(pct)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Progresso do nível ${level}: ${xpInLevel} de ${XP_PER_LEVEL} XP, faltam ${xpToNext} XP para o nível ${level + 1}`}
          >
            <div
              className={cn(
                "h-full rounded-full transition-all duration-1000 ease-out relative",
                `bg-gradient-to-r ${tier.gradient}`,
              )}
              style={{ width: `${animatedPct}%` }}
            >
              {/* Shimmer effect */}
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent -skew-x-12 animate-pulse" aria-hidden="true" />
            </div>
          </div>
          <div className="flex items-center justify-between mt-2 text-[10px] text-muted-foreground">
            <span>Total: <span className="font-bold text-foreground">{xp.toLocaleString("pt-BR")} XP</span></span>
            <span>{Math.round(animatedPct)}% até o próximo nível</span>
          </div>
        </div>

        {/* Tier ladder */}
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
            Patentes
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {TIERS.map((t) => {
              const Icon = t.icon;
              const unlocked = level >= t.minLevel;
              const isCurrent = t.key === tier.key;
              return (
                <div
                  key={t.key}
                  className={cn(
                    "relative rounded-xl border-2 p-2 text-center transition-all",
                    isCurrent && `border-transparent bg-gradient-to-br ${t.gradient} shadow-md ${t.glow}`,
                    !isCurrent && unlocked && "border-success/40 bg-success/5",
                    !unlocked && "border-border/50 opacity-50",
                  )}
                  title={`${t.name} · Nv ${t.minLevel}+ · ${t.perk}`}
                >
                  <div className="flex justify-center mb-0.5">
                    {isCurrent ? (
                      <span className="text-lg leading-none">{t.badge}</span>
                    ) : unlocked ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-success" />
                    ) : (
                      <Lock className="w-3 h-3 text-muted-foreground" />
                    )}
                  </div>
                  <Icon className={cn(
                    "w-4 h-4 mx-auto",
                    isCurrent ? "text-white" : unlocked ? "text-success" : "text-muted-foreground",
                  )} />
                  <div className={cn(
                    "text-[9px] font-bold mt-0.5 leading-tight truncate",
                    isCurrent && "text-white",
                  )}>
                    {t.name}
                  </div>
                  <div className={cn(
                    "text-[8px] leading-tight",
                    isCurrent ? "text-white/80" : "text-muted-foreground",
                  )}>
                    Nv {t.minLevel}+
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Next tier preview */}
        {upcoming && (
          <div className="flex items-center gap-3 p-3 rounded-xl bg-muted/40 border border-dashed border-border">
            <span className="text-2xl">{upcoming.badge}</span>
            <div className="flex-1 min-w-0">
              <div className="text-xs text-muted-foreground">Próxima patente</div>
              <div className="font-bold text-sm">{upcoming.name}</div>
              <div className="text-[10px] text-muted-foreground truncate">{upcoming.perk}</div>
            </div>
            <div className="text-right">
              <div className="text-xs font-bold text-primary">
                {(upcoming.minLevel - level)} Nv
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground ml-auto" />
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
