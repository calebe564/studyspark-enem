import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Card primitivo unificado. Camada única de superfície elevada com
 * padding consistente e header opcional. Substitui SaCard / cartões ad-hoc
 * em novos módulos sem quebrar os existentes.
 */
export interface CardProps {
  title?: ReactNode;
  description?: ReactNode;
  eyebrow?: string;
  actions?: ReactNode;
  footer?: ReactNode;
  padded?: boolean;
  interactive?: boolean;
  className?: string;
  bodyClassName?: string;
  children?: ReactNode;
}

export function Card({
  title,
  description,
  eyebrow,
  actions,
  footer,
  padded = true,
  interactive = false,
  className,
  bodyClassName,
  children,
}: CardProps) {
  return (
    <section
      className={cn(
        "rounded-xl border border-border bg-surface-elevated text-card-foreground shadow-sm overflow-hidden",
        interactive &&
          "transition-shadow hover:shadow-md focus-within:shadow-md",
        className,
      )}
    >
      {(title || actions || eyebrow || description) && (
        <header className="flex items-start justify-between gap-3 px-5 py-4 border-b border-border bg-surface-muted/40">
          <div className="min-w-0">
            {eyebrow && (
              <div className="text-eyebrow text-muted-foreground mb-1">
                {eyebrow}
              </div>
            )}
            {title && (
              <h2 className="text-h4 text-foreground leading-tight">
                {title}
              </h2>
            )}
            {description && (
              <p className="text-body-sm text-muted-foreground mt-1">
                {description}
              </p>
            )}
          </div>
          {actions && (
            <div className="flex items-center gap-2 shrink-0">{actions}</div>
          )}
        </header>
      )}
      <div className={cn(padded && "p-5", bodyClassName)}>{children}</div>
      {footer && (
        <footer className="px-5 py-3 border-t border-border bg-surface-muted/30 text-body-sm text-muted-foreground">
          {footer}
        </footer>
      )}
    </section>
  );
}
