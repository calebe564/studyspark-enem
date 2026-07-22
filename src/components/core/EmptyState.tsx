import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

/**
 * Estado vazio unificado. Utilizado por listas, tabelas e módulos
 * antes do primeiro dado. Substitui mensagens ad-hoc.
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center py-12 px-6",
        className,
      )}
    >
      {icon && (
        <div className="w-12 h-12 grid place-items-center rounded-full bg-surface-muted text-muted-foreground mb-3">
          {icon}
        </div>
      )}
      <h3 className="text-h4 text-foreground">{title}</h3>
      {description && (
        <p className="text-body-sm text-muted-foreground mt-1 max-w-md">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
