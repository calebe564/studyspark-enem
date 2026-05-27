import { Link } from "@tanstack/react-router";

/**
 * NORTA — Marca oficial.
 *
 * Composição: ícone geométrico de "N" em linhas finas com eixos cartesianos
 * sutis ao fundo e um ponto dourado proeminente no topo do eixo vertical
 * (o "north point"). Wordmark em ultralight com letter-spacing amplo.
 */

const GOLD = "#c9a96e";
const GOLD_LIGHT = "#e8c97e";

type NortaIconProps = {
  size?: number;
  variant?: "dark" | "light";
  className?: string;
};

export function NortaIcon({ size = 28, variant = "dark", className = "" }: NortaIconProps) {
  const stroke = variant === "light" ? "#0d0c0b" : GOLD;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      className={className}
      aria-hidden="true"
      role="img"
    >
      {/* Eixos cartesianos sutis */}
      <line x1="4" y1="20" x2="36" y2="20" stroke={GOLD} strokeWidth="1" opacity="0.18" strokeLinecap="round" />
      <line x1="20" y1="4" x2="20" y2="36" stroke={GOLD} strokeWidth="1" opacity="0.18" strokeLinecap="round" />

      {/* Pontos dourados nas extremidades dos eixos (baixa opacidade) */}
      <circle cx="4" cy="20" r="0.9" fill={GOLD} opacity="0.55" />
      <circle cx="36" cy="20" r="0.9" fill={GOLD} opacity="0.55" />
      <circle cx="20" cy="36" r="0.9" fill={GOLD} opacity="0.55" />

      {/* "N" geométrico minimalista — linhas finas */}
      <path
        d="M 9 30 L 9 10 L 31 30 L 31 10"
        stroke={stroke}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />

      {/* Vértices superiores do N — círculos dourados ligeiramente maiores */}
      <circle cx="9" cy="10" r="1.6" fill={GOLD} />
      <circle cx="31" cy="10" r="1.6" fill={GOLD} />

      {/* North point — círculo dourado proeminente no topo do eixo vertical */}
      <circle cx="20" cy="4" r="2.6" fill={GOLD_LIGHT} />
      <circle cx="20" cy="4" r="2.6" fill={GOLD} opacity="0.6" />
    </svg>
  );
}

type LogoProps = {
  className?: string;
  showTagline?: boolean;
  variant?: "dark" | "light";
  iconSize?: number;
};

export function Logo({
  className = "",
  showTagline = false,
  variant = "dark",
  iconSize = 30,
}: LogoProps) {
  const wordColor = variant === "light" ? "#0d0c0b" : GOLD;
  const lineColor = variant === "light" ? "#0d0c0b" : GOLD;

  return (
    <Link
      to="/"
      className={`flex items-center gap-3 shrink-0 min-w-0 ${className}`}
      aria-label="Norta — Página inicial"
    >
      <NortaIcon size={iconSize} variant={variant} />
      <span className="flex flex-col leading-none">
        <span
          className="font-display"
          style={{
            color: wordColor,
            fontWeight: 200,
            letterSpacing: "0.2em",
            fontSize: "1.05rem",
          }}
        >
          NORTA
        </span>
        {showTagline && (
          <>
            <span
              aria-hidden="true"
              className="mt-1.5 block h-px w-full"
              style={{ background: lineColor, opacity: 0.6 }}
            />
            <span
              className="mt-1.5 text-[9px] uppercase"
              style={{
                color: wordColor,
                opacity: 0.5,
                letterSpacing: "0.6em",
                fontWeight: 300,
              }}
            >
              Plataforma de Estudos
            </span>
          </>
        )}
      </span>
    </Link>
  );
}
