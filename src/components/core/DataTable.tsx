import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface DataTableColumn<T> {
  key: string;
  label: ReactNode;
  render: (row: T) => ReactNode;
  width?: string;
  align?: "left" | "right" | "center";
  className?: string;
  headerClassName?: string;
}

export interface DataTableProps<T extends { id: string | number }> {
  columns: DataTableColumn<T>[];
  rows: T[];
  empty?: ReactNode;
  loading?: boolean;
  onRowClick?: (row: T) => void;
  className?: string;
  dense?: boolean;
}

/**
 * DataTable unificada — camada única para tabelas.
 * Tipografia tabular, linhas alternadas discretas, foco acessível.
 */
export function DataTable<T extends { id: string | number }>({
  columns,
  rows,
  empty,
  loading,
  onRowClick,
  className,
  dense = false,
}: DataTableProps<T>) {
  if (loading) {
    return (
      <div className="p-8 text-center text-body-sm text-muted-foreground">
        Carregando…
      </div>
    );
  }
  if (rows.length === 0) {
    return (
      <div className="p-10 text-center text-body-sm text-muted-foreground">
        {empty ?? "Nenhum registro encontrado."}
      </div>
    );
  }
  return (
    <div className={cn("overflow-x-auto", className)}>
      <table className="w-full text-body-sm tabular-nums">
        <thead>
          <tr className="text-left border-b border-border">
            {columns.map((c) => (
              <th
                key={c.key}
                style={{ width: c.width, textAlign: c.align ?? "left" }}
                className={cn(
                  "text-eyebrow text-muted-foreground font-semibold px-4 py-3 bg-surface-muted/40",
                  c.headerClassName,
                )}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.id}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={cn(
                "border-b border-border/60 last:border-b-0 transition-colors",
                onRowClick &&
                  "cursor-pointer hover:bg-surface-muted/60 focus-within:bg-surface-muted/60",
              )}
            >
              {columns.map((c) => (
                <td
                  key={c.key}
                  style={{ textAlign: c.align ?? "left" }}
                  className={cn(
                    "px-4 text-foreground",
                    dense ? "py-2" : "py-3",
                    c.className,
                  )}
                >
                  {c.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
