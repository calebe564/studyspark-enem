import { GraduationCap } from "lucide-react";
import { Link } from "@tanstack/react-router";

/**
 * Logo oficial da marca Norta.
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
      aria-label="Norta — Página inicial"
    >
      {/* Wordmark com chapéu sobre o "O" */}
      <span className="relative font-display font-bold text-base lg:text-lg tracking-tight text-[#8ab4d9]">
        {/* Ícone de formatura sutil acima do "O" de "Bom" */}
        <span className="absolute -top-[13px] left-[11px] lg:left-[13px] pointer-events-none">
          <GraduationCap
            className="w-3 h-3 lg:w-[14px] lg:h-[14px] text-[#8ab4d9]"
            strokeWidth={2.2}
            aria-hidden="true"
          />
        </span>

        <span className="text-[#8ab4d9]">Norta </span>
        <span className="text-[#c9a84c]">Enem</span>
      </span>
    </Link>
  );
}
