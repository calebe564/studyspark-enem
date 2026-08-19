import type { ReactNode } from "react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

export interface KpiProps {
  label: string;
  value: string;
  delta?: { value: string; positive?: boolean };
  hint?: string;
  icon?: ReactNode;
  spark?: ReactNode;
  className?: string;
}

/**
 * KPI unificado. Tipografia tabular, contraste AA, sem gradientes
 * agressivos - pronto para dashboards executivos e módulos do professor.
 */
export function Kpi({
  label,
  value,
  delta,
  hint,
  icon,
  spark,
  className,
}: KpiProps) {
  return (
    <div
      className={cn(
        "rounded-xl border border-border bg-surface-elevated p-4 flex flex-col gap-3",
        className,
      )}
    >
      <div className="flex items-center justify-between">
        <span className="text-eyebrow text-muted-foreground">{label}</span>
        {icon && (
          <span
            className="w-8 h-8 grid place-items-center rounded-lg bg-primary/10 text-primary"
            aria-hidden
          >
            {icon}
          </span>
        )}
      </div>
      <div className="text-h2 tabular-nums text-foreground leading-none">
        {value}
      </div>
      <div className="flex items-end justify-between gap-3">
        <div className="flex items-center gap-2 text-body-sm">
          {delta && (
            <span
              className={cn(
                "inline-flex items-center gap-1 font-semibold tabular-nums px-1.5 py-0.5 rounded",
                delta.positive
                  ? "text-emerald-700 dark:text-emerald-300 bg-emerald-500/10"
                  : "text-rose-700 dark:text-rose-300 bg-rose-500/10",
              )}
            >
              {delta.positive ? (
                <TrendingUp className="w-3 h-3" />
              ) : (
                <TrendingDown className="w-3 h-3" />
              )}
              {delta.value}
            </span>
          )}
          {hint && <span className="text-muted-foreground">{hint}</span>}
        </div>
        {spark && <div className="h-8 w-24 opacity-80">{spark}</div>}
      </div>
    </div>
  );
}

export function KpiStrip({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      {children}
    </div>
  );
}
