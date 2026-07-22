import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface FieldProps {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  htmlFor?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}

/**
 * Wrapper de campo de formulário unificado.
 * Não substitui o `Form` do shadcn — encapsula label + hint + erro
 * com espaçamento e tipografia consistentes.
 */
export function Field({
  label,
  hint,
  error,
  htmlFor,
  required,
  children,
  className,
}: FieldProps) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {label && (
        <label
          htmlFor={htmlFor}
          className="text-body-sm font-semibold text-foreground"
        >
          {label}
          {required && (
            <span className="text-destructive ml-0.5" aria-hidden>
              *
            </span>
          )}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-body-xs text-destructive" role="alert">
          {error}
        </p>
      ) : (
        hint && (
          <p className="text-body-xs text-muted-foreground">{hint}</p>
        )
      )}
    </div>
  );
}
