import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { ArrowUpRight, ChevronRight, TrendingDown, TrendingUp } from "lucide-react";

/* ============================================================
   Componentes EXCLUSIVOS do Super Admin (SaaS premium).
   Não usar fora de /super-admin.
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
  actions?: { label: string; to?: string; onClick?: () => void; primary?: boolean; icon?: ReactNode }[];
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.2, 0.7, 0.2, 1] }}
      className="flex items-start justify-between flex-wrap gap-4 pb-6 mb-6 border-b border-[var(--sa-border)]"
    >
      <div className="min-w-0">
        {eyebrow && (
          <div className="text-[10.5px] tracking-[0.22em] font-bold text-[var(--sa-text-soft)] mb-2.5 uppercase flex items-center gap-2">
            <span className="w-1 h-1 rounded-full bg-[var(--sa-accent)] sa-pulse-dot" />
            {eyebrow}
          </div>
        )}
        <h1 className="sa-display text-[26px] sm:text-[32px] font-bold text-[var(--sa-text)] leading-[1.05]">
          {title}
        </h1>
        {description && (
          <p className="text-[13.5px] text-[var(--sa-text-muted)] mt-2.5 max-w-2xl leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {actions && actions.length > 0 && (
        <div className="flex flex-wrap gap-2 shrink-0">
          {actions.map((a, i) => {
            const cls = `sa-btn ${a.primary ? "sa-btn-primary" : "sa-btn-secondary"}`;
            const inner = (
              <>
                {a.icon}
                {a.label}
              </>
            );
            return a.to ? (
              <Link key={i} to={a.to as never} className={cls}>{inner}</Link>
            ) : (
              <button key={i} onClick={a.onClick} className={cls}>{inner}</button>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}

export function SaCard({
  title,
  description,
  actions,
  children,
  padded = true,
  delay = 0,
  glow = false,
}: {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children?: ReactNode;
  padded?: boolean;
  delay?: number;
  glow?: boolean;
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay, ease: [0.2, 0.7, 0.2, 1] }}
      className={`sa-card overflow-hidden ${glow ? "sa-card-gradient" : ""}`}
    >
      {(title || actions) && (
        <header className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--sa-border)] bg-gradient-to-b from-white/[0.02] to-transparent">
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
    </motion.section>
  );
}

export function SaKpi({
  label,
  value,
  delta,
  hint,
  icon,
  spark,
  delay = 0,
}: {
  label: string;
  value: string;
  delta?: { value: string; positive?: boolean };
  hint?: string;
  icon?: ReactNode;
  spark?: ReactNode;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay, ease: [0.2, 0.7, 0.2, 1] }}
      whileHover={{ y: -3 }}
      className="sa-card sa-card-hover p-4 relative overflow-hidden"
    >
      <div
        className="pointer-events-none absolute -top-12 -right-12 w-40 h-40 rounded-full opacity-25"
        style={{ background: "var(--sa-gradient-soft)", filter: "blur(40px)" }}
      />
      <div className="relative">
        <div className="flex items-center justify-between mb-3">
          <span className="text-[10.5px] uppercase tracking-[0.14em] font-semibold text-[var(--sa-text-soft)]">
            {label}
          </span>
          {icon && (
            <span
              className="w-8 h-8 grid place-items-center rounded-lg text-white"
              style={{ background: "var(--sa-gradient)" }}
            >
              {icon}
            </span>
          )}
        </div>
        <div className="sa-display text-[28px] font-bold tracking-tight text-[var(--sa-text)] tabular-nums leading-none">
          {value}
        </div>
        <div className="flex items-end justify-between mt-3 gap-3">
          <div className="text-[11.5px] flex items-center gap-2">
            {delta && (
              <span
                className={`inline-flex items-center gap-1 font-semibold tabular-nums px-1.5 py-0.5 rounded ${
                  delta.positive
                    ? "text-emerald-300 bg-emerald-400/10"
                    : "text-rose-300 bg-rose-400/10"
                }`}
              >
                {delta.positive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                {delta.value}
              </span>
            )}
            {hint && <span className="text-[var(--sa-text-soft)]">{hint}</span>}
          </div>
          {spark && <div className="h-8 w-24 opacity-80">{spark}</div>}
        </div>
      </div>
    </motion.div>
  );
}

export function SaModuleGrid({
  items,
}: {
  items: { title: string; description: string; to: string; icon: ReactNode }[];
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {items.map((it, i) => (
        <motion.div
          key={it.to}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.04 * i }}
        >
          <Link
            to={it.to as never}
            className="sa-card sa-card-hover p-4 flex items-start gap-3 group block h-full"
          >
            <span
              className="shrink-0 w-10 h-10 rounded-lg grid place-items-center text-white"
              style={{ background: "var(--sa-gradient)" }}
            >
              {it.icon}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[14px] text-[var(--sa-text)] truncate">
                  {it.title}
                </span>
                <ArrowUpRight className="w-4 h-4 text-[var(--sa-text-soft)] group-hover:text-[var(--sa-primary-hover)] transition" />
              </div>
              <p className="text-[12px] text-[var(--sa-text-muted)] mt-1 leading-snug">
                {it.description}
              </p>
            </div>
          </Link>
        </motion.div>
      ))}
    </div>
  );
}

/* ----------------------------------------------------------------
   Compat layer para páginas antigas que ainda importam
   SuperAdminSection / SuperAdminCardGrid.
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
    <div className="p-5 sm:p-8 max-w-[1500px] mx-auto">
      <SaPageHeader eyebrow={eyebrow} title={title} description={description} actions={actions} />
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

/* ============================================================
   Filtros / chips
   ============================================================ */
export function SaFilterBar({
  filters,
  active,
  onSelect,
  right,
}: {
  filters: { id: string; label: string; count?: number }[];
  active: string;
  onSelect: (id: string) => void;
  right?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 flex-wrap">
      <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[var(--sa-surface-2)] border border-[var(--sa-border)]">
        {filters.map((f) => {
          const isActive = active === f.id;
          return (
            <button
              key={f.id}
              onClick={() => onSelect(f.id)}
              className={`relative px-3 py-1.5 rounded-lg text-[12px] font-semibold transition flex items-center gap-1.5 ${
                isActive
                  ? "text-white"
                  : "text-[var(--sa-text-muted)] hover:text-[var(--sa-text)]"
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="sa-filter-bg"
                  className="absolute inset-0 rounded-lg"
                  style={{ background: "var(--sa-gradient)" }}
                  transition={{ type: "spring", bounce: 0.2, duration: 0.5 }}
                />
              )}
              <span className="relative">{f.label}</span>
              {typeof f.count === "number" && (
                <span
                  className={`relative text-[10px] px-1.5 py-0.5 rounded-full ${
                    isActive ? "bg-white/20 text-white" : "bg-white/[0.05] text-[var(--sa-text-soft)]"
                  }`}
                >
                  {f.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {right}
    </div>
  );
}

/* ============================================================
   Tabela enterprise
   ============================================================ */
export function SaTable<T extends { id: string }>({
  columns,
  rows,
  empty,
}: {
  columns: { key: string; label: string; render: (row: T) => ReactNode; width?: string; align?: "left" | "right" | "center" }[];
  rows: T[];
  empty?: ReactNode;
}) {
  if (rows.length === 0) {
    return (
      <div className="p-10 text-center text-[var(--sa-text-soft)] text-[13px]">
        {empty ?? "Nenhum registro encontrado."}
      </div>
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="sa-table">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} style={{ width: c.width, textAlign: c.align ?? "left" }}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              {columns.map((c) => (
                <td key={c.key} style={{ textAlign: c.align ?? "left" }}>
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

/* ============================================================
   Status row (system health)
   ============================================================ */
export function SaStatusRow({ label, status }: { label: string; status: "ok" | "warn" | "down" }) {
  const cfg = {
    ok:   { color: "#34d399", text: "Operacional", badge: "sa-badge-success" },
    warn: { color: "#fbbf24", text: "Degradado",   badge: "sa-badge-warn" },
    down: { color: "#f87171", text: "Indisponível", badge: "sa-badge-danger" },
  }[status];
  return (
    <div className="flex items-center justify-between px-5 py-2.5 text-[13px] border-b border-[var(--sa-border)] last:border-b-0">
      <span className="flex items-center gap-2.5 text-[var(--sa-text)]">
        <span className="w-1.5 h-1.5 rounded-full sa-pulse-dot" style={{ background: cfg.color }} />
        {label}
      </span>
      <span className={`sa-badge ${cfg.badge}`}>{cfg.text}</span>
    </div>
  );
}

/* ============================================================
   Inline link / row chevron (helpers)
   ============================================================ */
export function SaRowLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to as never} className="flex items-center gap-1 text-[12px] font-semibold text-[var(--sa-primary-hover)] hover:underline">
      {children}
      <ChevronRight className="w-3 h-3" />
    </Link>
  );
}
