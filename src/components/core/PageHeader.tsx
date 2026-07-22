import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Cabeçalho de página unificado. Substitui progressivamente SaPageHeader
 * e headers ad-hoc espalhados pelas rotas. Não altera navegação nem lógica.
 */
export interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        "flex items-start justify-between flex-wrap gap-4 pb-6 mb-6 border-b border-border",
        className,
      )}
    >
      <div className="min-w-0">
        {eyebrow && (
          <div className="text-eyebrow text-muted-foreground mb-2 flex items-center gap-2">
            <span className="w-1 h-1 rounded-full bg-primary" aria-hidden />
            {eyebrow}
          </div>
        )}
        <h1 className="text-h1 text-foreground">{title}</h1>
        {description && (
          <p className="text-body text-muted-foreground mt-2 max-w-2xl">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap gap-2 shrink-0">{actions}</div>
      )}
    </header>
  );
}
