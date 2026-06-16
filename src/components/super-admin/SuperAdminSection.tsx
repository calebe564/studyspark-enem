import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";

/* ============================================================
   Componentes EXCLUSIVOS do Super Admin.
   Não usar fora de /super-admin.
   Visual: ERP corporativo (claro, denso, indigo).
   ============================================================ */

export function SaPageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: { label: string; to?: string; onClick?: () => void; primary?: boolean }[];
}) {
  return (
    <div className="flex items-start justify-between flex-wrap gap-4 pb-5 mb-6 border-b border-[var(--sa-border)]">
      <div className="min-w-0">
        {eyebrow && (
          <div className="text-[10px] tracking-[0.18em] font-bold text-[var(--sa-text-soft)] mb-2 uppercase">
            {eyebrow}
          </div>
        )}
        <h1 className="text-[22px] sm:text-[26px] font-semibold text-[var(--sa-text)] leading-tight">
          {title}
        </h1>
        {description && (
          <p className="text-[13.5px] text-[var(--sa-text-muted)] mt-1.5 max-w-2xl">
            {description}
          </p>
        )}
      </div>
      {actions && actions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {actions.map((a, i) => {
            const cls = `sa-btn ${a.primary ? "sa-btn-primary" : "sa-btn-secondary"}`;
            return a.to ? (
              <Link key={i} to={a.to as never} className={cls}>{a.label}</Link>
            ) : (
              <button key={i} onClick={a.onClick} className={cls}>{a.label}</button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function SaCard({
  title,
  description,
  actions,
  children,
  padded = true,
}: {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children?: ReactNode;
  padded?: boolean;
}) {
  return (
    <section className="sa-card overflow-hidden">
      {(title || actions) && (
        <header className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--sa-border)] bg-[var(--sa-surface-2)]">
          <div className="min-w-0">
            {title && (
              <h2 className="text-[13px] font-semibold text-[var(--sa-text)] tracking-tight">
                {title}
              </h2>
            )}
            {description && (
              <p className="text-[11.5px] text-[var(--sa-text-soft)] mt-0.5">{description}</p>
            )}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={padded ? "p-5" : ""}>{children}</div>
    </section>
  );
}

export function SaKpi({
  label,
  value,
  delta,
  hint,
  icon,
}: {
  label: string;
  value: string;
  delta?: { value: string; positive?: boolean };
  hint?: string;
  icon?: ReactNode;
}) {
  return (
    <div className="sa-card p-4 flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[var(--sa-text-soft)]">
          {label}
        </span>
        {icon && (
          <span className="w-7 h-7 grid place-items-center rounded-md bg-[var(--sa-primary-soft)] text-[var(--sa-primary)]">
            {icon}
          </span>
        )}
      </div>
      <div className="text-[26px] font-semibold tracking-tight text-[var(--sa-text)] tabular-nums">
        {value}
      </div>
      <div className="flex items-center justify-between text-[11.5px]">
        {delta ? (
          <span
            className={`font-semibold tabular-nums ${
              delta.positive ? "text-[var(--sa-success)]" : "text-[var(--sa-danger)]"
            }`}
          >
            {delta.positive ? "▲" : "▼"} {delta.value}
          </span>
        ) : <span />}
        {hint && <span className="text-[var(--sa-text-soft)]">{hint}</span>}
      </div>
    </div>
  );
}

export function SaModuleGrid({
  items,
}: {
  items: { title: string; description: string; to: string; icon: ReactNode }[];
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {items.map((it) => (
        <Link
          key={it.to}
          to={it.to as never}
          className="sa-card sa-card-hover p-4 flex items-start gap-3 transition group"
        >
          <span className="shrink-0 w-9 h-9 rounded-md bg-[var(--sa-primary-soft)] text-[var(--sa-primary)] grid place-items-center">
            {it.icon}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[14px] text-[var(--sa-text)] truncate">
                {it.title}
              </span>
              <ChevronRight className="w-4 h-4 text-[var(--sa-text-soft)] group-hover:text-[var(--sa-primary)]" />
            </div>
            <p className="text-[12px] text-[var(--sa-text-muted)] mt-1 leading-snug">
              {it.description}
            </p>
          </div>
        </Link>
      ))}
    </div>
  );
}

/* ----------------------------------------------------------------
   Compat layer: páginas antigas importam `SuperAdminSection` /
   `SuperAdminCardGrid`. Mantemos a API mas renderizamos com o
   novo visual corporativo para herdar o tema automaticamente.
   ---------------------------------------------------------------- */

export function SuperAdminSection({
  eyebrow,
  title,
  description,
  actions,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: { label: string; to: string; primary?: boolean }[];
  children?: ReactNode;
}) {
  return (
    <div className="p-5 sm:p-8 max-w-[1400px] mx-auto">
      <SaPageHeader
        eyebrow={eyebrow}
        title={title}
        description={description}
        actions={actions}
      />
      <div className="space-y-5">{children}</div>
    </div>
  );
}

export function SuperAdminCardGrid({
  items,
}: {
  items: { title: string; description: string; to: string; icon: ReactNode }[];
}) {
  return <SaModuleGrid items={items} />;
}
