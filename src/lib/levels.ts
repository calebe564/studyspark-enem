import { Sparkles, Flame, Brain, Crown, Trophy, type LucideIcon } from "lucide-react";

export type Tier = {
  key: string;
  name: string;
  minLevel: number;
  maxLevel: number;
  icon: LucideIcon;
  gradient: string;
  glow: string;
  badge: string;
  perk: string;
};

export const TIERS: Tier[] = [
  {
    key: "iniciante",
    name: "Iniciante",
    minLevel: 1,
    maxLevel: 4,
    icon: Sparkles,
    gradient: "from-slate-400 to-slate-600",
    glow: "shadow-slate-500/40",
    badge: "🌱",
    perk: "Acesso ao plano básico",
  },
  {
    key: "aprendiz",
    name: "Aprendiz",
    minLevel: 5,
    maxLevel: 9,
    icon: Flame,
    gradient: "from-blue-500 to-cyan-500",
    glow: "shadow-blue-500/40",
    badge: "🔥",
    perk: "+10% XP em aulas",
  },
  {
    key: "estrategista",
    name: "Estrategista",
    minLevel: 10,
    maxLevel: 19,
    icon: Brain,
    gradient: "from-purple-500 to-fuchsia-500",
    glow: "shadow-purple-500/40",
    badge: "🧠",
    perk: "Desafios semanais liberados",
  },
  {
    key: "elite",
    name: "Elite",
    minLevel: 20,
    maxLevel: 39,
    icon: Crown,
    gradient: "from-amber-500 via-orange-500 to-red-500",
    glow: "shadow-orange-500/50",
    badge: "👑",
    perk: "Acesso a simulados Elite",
  },
  {
    key: "mestre",
    name: "Mestre ENEM",
    minLevel: 40,
    maxLevel: 999,
    icon: Trophy,
    gradient: "from-yellow-400 via-amber-500 to-yellow-600",
    glow: "shadow-yellow-500/60",
    badge: "🏆",
    perk: "Mentoria exclusiva + status de Mestre",
  },
];

export function tierForLevel(level: number): Tier {
  return TIERS.find((t) => level >= t.minLevel && level <= t.maxLevel) ?? TIERS[0];
}

export function nextTier(level: number): Tier | null {
  const current = tierForLevel(level);
  const idx = TIERS.indexOf(current);
  return idx < TIERS.length - 1 ? TIERS[idx + 1] : null;
}

// Each level requires 500 XP (matches existing useStudyPlan logic)
export const XP_PER_LEVEL = 500;
