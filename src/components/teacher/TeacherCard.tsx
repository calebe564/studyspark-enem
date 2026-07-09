/**
 * Cartão premium reutilizável da área do professor (PROVAZ).
 *
 * Design system:
 *  - fundo escuro (bg-white/[0.03]) com borda sutil (border-white/5)
 *  - hover eleva a borda para emerald/cyan (identidade do professor)
 *  - conteúdo interno controlado pelo consumidor (padding livre)
 */
import type { ReactNode } from "react";
import { motion, type HTMLMotionProps } from "framer-motion";

type Props = HTMLMotionProps<"div"> & {
  children: ReactNode;
  interactive?: boolean;
  glow?: "emerald" | "cyan" | "violet" | "amber" | "none";
  className?: string;
};

const glowMap: Record<NonNullable<Props["glow"]>, string> = {
  emerald: "hover:border-emerald-400/40 hover:shadow-[0_0_0_1px_rgba(52,211,153,0.15),0_20px_60px_-20px_rgba(52,211,153,0.35)]",
  cyan: "hover:border-cyan-400/40 hover:shadow-[0_0_0_1px_rgba(34,211,238,0.15),0_20px_60px_-20px_rgba(34,211,238,0.35)]",
  violet: "hover:border-violet-400/40 hover:shadow-[0_0_0_1px_rgba(167,139,250,0.15),0_20px_60px_-20px_rgba(167,139,250,0.35)]",
  amber: "hover:border-amber-400/40 hover:shadow-[0_0_0_1px_rgba(251,191,36,0.15),0_20px_60px_-20px_rgba(251,191,36,0.3)]",
  none: "",
};

export function TeacherCard({
  children,
  interactive = false,
  glow = "emerald",
  className = "",
  ...rest
}: Props) {
  return (
    <motion.div
      {...rest}
      whileHover={interactive ? { y: -2 } : undefined}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className={[
        "relative rounded-xl border border-white/5 bg-white/[0.03] backdrop-blur-sm transition-colors",
        interactive ? "cursor-pointer" : "",
        glow !== "none" ? glowMap[glow] : "",
        className,
      ].join(" ")}
    >
      {children}
    </motion.div>
  );
}
