import { GraduationCap } from "lucide-react";
import { Link } from "@tanstack/react-router";

/**
 * Logo oficial da marca Bom Estudo Enem.
 *
 * Design minimalista: o nome é escrito em sans-serif moderna (Sora) com cor
 * azul-marinho sofisticada. Um ícone sutil de chapéu de formatura (Lucide)
 * flutua acima da letra "O" de "Bom", simulando um logotipo institucional
 * de educação.
 */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link
      to="/"
      className={`flex items-center gap-2 shrink-0 min-w-0 ${className}`}
      aria-label="Bom Estudo Enem — Página inicial"
    >
      {/* Wordmark com chapéu sobre o "O" */}
      <span
        className="relative font-display font-bold text-base lg:text-lg tracking-tight"
        style={{ color: "#1a3a5c" }}
      >
        {/* Ícone de formatura sutil acima do "O" */}
        <span className="absolute -top-[14px] left-[13px] lg:left-[15px] pointer-events-none">
          <GraduationCap
            className="w-[13px] h-[13px] lg:w-[15px] lg:h-[15px]"
            style={{ color: "#1a3a5c" }}
            strokeWidth={2.2}
            aria-hidden="true"
          />
        </span>

        <span className="text-[#1a3a5c]">B</span>
        <span className="text-[#1a3a5c]">o</span>
        <span className="text-[#1a3a5c]">m</span>
        <span className="text-[#1a3a5c]"> </span>
        <span className="text-[#1a3a5c]">E</span>
        <span className="text-[#1a3a5c]">s</span>
        <span className="text-[#1a3a5c]">t</span>
        <span className="text-[#1a3a5c]">u</span>
        <span className="text-[#1a3a5c]">d</span>
        <span className="text-[#1a3a5c]">o</span>
        <span className="text-[#1a3a5c]"> </span>
        <span className="text-[#c9a84c]">Enem</span>
      </span>
    </Link>
  );
}
