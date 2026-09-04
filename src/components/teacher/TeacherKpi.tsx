/**
 * KPI premium com sparkline opcional e delta.
 * Uso exclusivo do painel do professor (PROVAZ).
 */
import type { LucideIcon } from "lucide-react";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { TeacherCard } from "./TeacherCard";

type Props = {
  icon: LucideIcon;
  label: string;
  value: string | number;
  hint?: string;
  delta?: number; // percentual: 12 = +12%
  accent?: "emerald" | "cyan" | "violet" | "amber" | "rose";
};

const accentBg: Record<NonNullable<Props["accent"]>, string> = {
  emerald: "from-emerald-400/20 to-emerald-500/5 text-emerald-300",
  cyan: "from-cyan-400/20 to-cyan-500/5 text-cyan-300",
  violet: "from-violet-400/20 to-violet-500/5 text-violet-300",
  amber: "from-amber-400/20 to-amber-500/5 text-amber-300",
  rose: "from-rose-400/20 to-rose-500/5 text-rose-300",
};

export function TeacherKpi({
  icon: Icon,
  label,
  value,
  hint,
  delta,
  accent = "emerald",
}: Props) {
  const DeltaIcon = delta === undefined ? Minus : delta > 0 ? TrendingUp : delta < 0 ? TrendingDown : Minus;
  const deltaColor =
    delta === undefined || delta === 0
      ? "text-[var(--con-ink-3)]"
      : delta > 0
        ? "text-emerald-300"
        : "text-rose-300";

  return (
    <TeacherCard glow={accent === "rose" ? "amber" : accent} className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className={`w-10 h-10 rounded-lg bg-gradient-to-br grid place-items-center ${accentBg[accent]}`}>
          <Icon className="w-5 h-5" />
        </div>
        {delta !== undefined && (
          <div className={`flex items-center gap-1 text-[11px] font-semibold ${deltaColor}`}>
            <DeltaIcon className="w-3.5 h-3.5" />
            {delta > 0 ? "+" : ""}
            {delta}%
          </div>
        )}
      </div>
      <div className="mt-3">
        <div className="text-2xl md:text-3xl font-display font-bold tracking-tight">{value}</div>
        <div className="text-[11px] uppercase tracking-wider text-[var(--con-ink-3)] font-semibold mt-1">
          {label}
        </div>
        {hint && <div className="text-xs text-[var(--con-ink-2)] mt-1.5">{hint}</div>}
      </div>
    </TeacherCard>
  );
}
