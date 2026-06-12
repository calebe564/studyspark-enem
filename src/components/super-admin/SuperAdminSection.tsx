import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";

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
    <div className="p-5 sm:p-8 space-y-6">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <div className="text-[10px] tracking-[0.3em] text-amber-400 font-bold mb-2">
            {eyebrow.toUpperCase()}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-black">{title}</h1>
          <p className="text-white/50 text-sm mt-1.5 max-w-2xl">{description}</p>
        </div>
        {actions && actions.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {actions.map((a) => (
              <Link
                key={a.to}
                to={a.to as never}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition border ${
                  a.primary
                    ? "bg-gradient-to-r from-amber-400 to-orange-500 text-black border-transparent hover:opacity-90"
                    : "bg-white/[0.04] text-white/80 border-white/10 hover:bg-white/[0.08]"
                }`}
              >
                {a.label}
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            ))}
          </div>
        )}
      </div>
      {children}
    </div>
  );
}

export function SuperAdminCardGrid({ items }: { items: { title: string; description: string; to: string; icon: ReactNode }[] }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {items.map((it) => (
        <Link
          key={it.to}
          to={it.to as never}
          className="group rounded-2xl bg-gradient-to-b from-white/[0.04] to-white/[0.01] border border-white/10 p-5 hover:border-amber-400/40 hover:bg-white/[0.06] transition relative overflow-hidden"
        >
          <div className="absolute -top-10 -right-10 w-28 h-28 rounded-full bg-amber-400/10 blur-2xl group-hover:bg-amber-400/20 transition" />
          <div className="relative">
            <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-400/30 grid place-items-center mb-3 text-amber-300">
              {it.icon}
            </div>
            <div className="font-display font-black">{it.title}</div>
            <p className="text-xs text-white/50 mt-1">{it.description}</p>
            <div className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-amber-300">
              Abrir <ArrowUpRight className="w-3 h-3" />
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}
