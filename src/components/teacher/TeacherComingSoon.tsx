/**
 * Página "Em breve" premium para módulos do professor ainda não construídos.
 *
 * Uso: cada rota scaffold (cursos, banco de questões, simulados, redações,
 * analytics, estúdio, calendário, comunicação, arquivos, IA) renderiza este
 * componente com título, descrição e lista de features previstas. Assim o
 * shell do professor já reflete o produto final sem prometer código morto.
 */
import type { LucideIcon } from "lucide-react";
import { Sparkles, ArrowLeft, CheckCircle2 } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { TeacherCard } from "./TeacherCard";

type Accent = "emerald" | "cyan" | "violet" | "amber" | "rose";

const accentMap: Record<Accent, { bg: string; text: string; ring: string }> = {
  emerald: { bg: "from-emerald-400 to-cyan-500", text: "text-emerald-300", ring: "ring-emerald-400/30" },
  cyan: { bg: "from-cyan-400 to-sky-500", text: "text-cyan-300", ring: "ring-cyan-400/30" },
  violet: { bg: "from-violet-400 to-fuchsia-500", text: "text-violet-300", ring: "ring-violet-400/30" },
  amber: { bg: "from-amber-400 to-orange-500", text: "text-amber-300", ring: "ring-amber-400/30" },
  rose: { bg: "from-rose-400 to-pink-500", text: "text-rose-300", ring: "ring-rose-400/30" },
};

export function TeacherComingSoon({
  icon: Icon,
  title,
  eyebrow,
  description,
  features,
  accent = "emerald",
  eta,
}: {
  icon: LucideIcon;
  title: string;
  eyebrow?: string;
  description: string;
  features: string[];
  accent?: Accent;
  eta?: string;
}) {
  const a = accentMap[accent];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <Link
        to="/dashboard-professor"
        className="inline-flex items-center gap-2 text-xs text-white/50 hover:text-white transition mb-6"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Voltar ao painel
      </Link>

      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
      >
        <div className="flex items-center gap-4 mb-6">
          <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${a.bg} grid place-items-center shadow-lg ring-4 ${a.ring}`}>
            <Icon className="w-7 h-7 text-white" />
          </div>
          <div className="min-w-0">
            {eyebrow && (
              <div className="text-[11px] tracking-[0.25em] text-white/40 font-bold">
                {eyebrow}
              </div>
            )}
            <h1 className="text-2xl sm:text-3xl font-display font-bold tracking-tight truncate">
              {title}
            </h1>
          </div>
        </div>

        <TeacherCard glow={accent === "rose" ? "amber" : accent} className="p-6 sm:p-8">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest mb-3">
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/5 border border-white/10 ${a.text}`}>
              <Sparkles className="w-3 h-3" /> Em breve
            </span>
            {eta && <span className="text-white/40">· {eta}</span>}
          </div>
          <p className="text-white/70 leading-relaxed max-w-2xl">{description}</p>

          <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
            {features.map((f) => (
              <div key={f} className="flex items-start gap-2.5 p-3 rounded-lg bg-white/[0.02] border border-white/5">
                <CheckCircle2 className={`w-4 h-4 mt-0.5 shrink-0 ${a.text}`} />
                <span className="text-sm text-white/80">{f}</span>
              </div>
            ))}
          </div>

          <div className="mt-6 pt-5 border-t border-white/5 text-xs text-white/40">
            Este módulo faz parte da atualização premium da área do professor PROVAZ e será liberado nas próximas fases.
          </div>
        </TeacherCard>
      </motion.div>
    </div>
  );
}
