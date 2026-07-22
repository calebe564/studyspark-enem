import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface ToolbarProps {
  left?: ReactNode;
  right?: ReactNode;
  className?: string;
}

/**
 * Barra de ferramentas de listagens / filtros / buscas.
 * Layout consistente entre módulos.
 */
export function Toolbar({ left, right, className }: ToolbarProps) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 flex-wrap mb-4",
        className,
      )}
    >
      <div className="flex items-center gap-2 flex-wrap">{left}</div>
      {right && (
        <div className="flex items-center gap-2 flex-wrap">{right}</div>
      )}
    </div>
  );
}
