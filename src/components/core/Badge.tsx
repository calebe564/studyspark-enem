import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type Tone =
  | "neutral"
  | "primary"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "muted";

const tones: Record<Tone, string> = {
  neutral:
    "bg-surface-muted text-foreground border border-border",
  primary:
    "bg-primary/10 text-primary border border-primary/20",
  success:
    "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20",
  warning:
    "bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20",
  danger:
    "bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/20",
  info: "bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20",
  muted:
    "bg-transparent text-muted-foreground border border-border",
};

export interface StatusBadgeProps {
  tone?: Tone;
  children: ReactNode;
  icon?: ReactNode;
  dot?: boolean;
  className?: string;
}

/**
 * Badge de status unificado (não conflita com shadcn `Badge`).
 * Uso principal: rótulos de status em tabelas, cards e listas.
 */
export function StatusBadge({
  tone = "neutral",
  children,
  icon,
  dot,
  className,
}: StatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-body-xs font-semibold whitespace-nowrap",
        tones[tone],
        className,
      )}
    >
      {dot && (
        <span
          className="w-1.5 h-1.5 rounded-full bg-current"
          aria-hidden
        />
      )}
      {icon}
      {children}
    </span>
  );
}
