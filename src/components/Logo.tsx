import { Link } from "@tanstack/react-router";

/**
 * BOM ESTUDO — Marca oficial.
 *
 * Wordmark moderno minimalista com chapéu de formatura integrado no "O" de "Bom",
 * levemente inclinado. Paleta: azul escuro, branco e dourado suave.
 *
 * Componentes exportados:
 *  - <BomEstudoIcon />   → ícone quadrado (favicon / mobile / avatar)
 *  - <Logo />            → versão horizontal com wordmark
 */

const NAVY = "#0A1A3A";       // azul escuro
const NAVY_DEEP = "#050d1f";
const WHITE = "#ffffff";
const GOLD = "#D4B26A";       // dourado suave
const GOLD_LIGHT = "#E9CC8A";

/* -------------------------------------------------------------------------- */
/*  Ícone — "O" com chapéu (usa-se como favicon / mobile / app icon)          */
/* -------------------------------------------------------------------------- */

type IconProps = {
  size?: number;
  /** "dark" = fundo escuro (usa branco/dourado); "light" = fundo claro (usa navy/dourado) */
  variant?: "dark" | "light";
  /** Se true, desenha um quadrado arredondado de fundo (modo app icon / favicon). */
  withBackdrop?: boolean;
  className?: string;
};

export function BomEstudoIcon({
  size = 32,
  variant = "dark",
  withBackdrop = false,
  className = "",
}: IconProps) {
  const ring = variant === "light" ? NAVY : WHITE;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
      role="img"
    >
      {withBackdrop && (
        <>
          <rect width="64" height="64" rx="14" fill={NAVY} />
          <rect
            width="64"
            height="64"
            rx="14"
            fill="url(#beGrad)"
            opacity="0.35"
          />
          <defs>
            <linearGradient id="beGrad" x1="0" y1="0" x2="64" y2="64">
              <stop offset="0%" stopColor={NAVY} />
              <stop offset="100%" stopColor={NAVY_DEEP} />
            </linearGradient>
          </defs>
        </>
      )}

      {/* O — anel principal */}
      <circle
        cx="32"
        cy="36"
        r="16"
        stroke={ring}
        strokeWidth="3.25"
        fill="none"
      />

      {/* Chapéu de formatura — levemente inclinado (~ -12°), integrado no topo do O */}
      <g transform="rotate(-12 32 20)">
        {/* Mortarboard (placa quadrada) */}
        <path
          d="M 32 10 L 52 18 L 32 26 L 12 18 Z"
          fill={GOLD}
        />
        <path
          d="M 32 10 L 52 18 L 32 26 L 12 18 Z"
          fill={GOLD_LIGHT}
          opacity="0.45"
        />
        {/* Base/cap (cilindro do chapéu) — fica encaixada no topo do O */}
        <path
          d="M 22 21 Q 32 28 42 21 L 42 25 Q 32 31 22 25 Z"
          fill={GOLD}
        />
        {/* Borla (tassel) */}
        <line
          x1="46"
          y1="18"
          x2="50"
          y2="30"
          stroke={GOLD}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <circle cx="50.5" cy="31.5" r="2" fill={GOLD_LIGHT} />
        {/* Botão central da placa */}
        <circle cx="32" cy="18" r="1.4" fill={NAVY} opacity="0.85" />
      </g>
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/*  Logo horizontal (com wordmark)                                            */
/* -------------------------------------------------------------------------- */

type LogoProps = {
  className?: string;
  showTagline?: boolean;
  /** "dark" para fundos escuros (texto claro); "light" para fundos claros (texto navy) */
  variant?: "dark" | "light";
  iconSize?: number;
  /** Se true, esconde o wordmark (somente ícone). Útil para mobile/colapsado. */
  iconOnly?: boolean;
};

export function Logo({
  className = "",
  showTagline = false,
  variant = "dark",
  iconSize = 34,
  iconOnly = false,
}: LogoProps) {
  const wordPrimary = variant === "light" ? NAVY : WHITE;
  const wordSecondary = variant === "light" ? NAVY : "#E6ECF7";
  const accent = GOLD;
  const lineColor = variant === "light" ? NAVY : WHITE;

  return (
    <Link
      to="/"
      className={`flex items-center gap-3 shrink-0 min-w-0 ${className}`}
      aria-label="Bom Estudo — Página inicial"
    >
      <BomEstudoIcon size={iconSize} variant={variant} />

      {!iconOnly && (
        <span className="flex flex-col leading-none">
          <span
            className="font-display flex items-baseline gap-1.5"
            style={{
              fontWeight: 600,
              letterSpacing: "-0.01em",
              fontSize: "1.15rem",
            }}
          >
            <span style={{ color: wordPrimary }}>Bom</span>
            <span style={{ color: wordSecondary, fontWeight: 300 }}>Estudo</span>
            <span
              aria-hidden="true"
              className="inline-block"
              style={{
                width: 4,
                height: 4,
                borderRadius: 9999,
                background: accent,
                transform: "translateY(-2px)",
              }}
            />
          </span>
          {showTagline && (
            <>
              <span
                aria-hidden="true"
                className="mt-1.5 block h-px w-full"
                style={{ background: lineColor, opacity: 0.25 }}
              />
              <span
                className="mt-1.5 text-[9px] uppercase"
                style={{
                  color: wordPrimary,
                  opacity: 0.55,
                  letterSpacing: "0.45em",
                  fontWeight: 400,
                }}
              >
                Aprovação ENEM
              </span>
            </>
          )}
        </span>
      )}
    </Link>
  );
}

/* Compat: alguns lugares ainda importam NortaIcon — mantém alias. */
export const NortaIcon = BomEstudoIcon;
