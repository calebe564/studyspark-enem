import { Link } from "@tanstack/react-router";

/**
 * NORTA ACADEMY — Marca oficial.
 *
 * Identidade premium, minimalista e tecnológica.
 * Conceito: "Direção para a Aprovação" — uma seta/agulha de bússola
 * apontando para o norte, integrada em um quadrado preto com acento
 * vermelho.
 *
 * Paleta:
 *   #0F0F0F  preto
 *   #E53935  vermelho
 *   #FFFFFF  branco
 *
 * Componentes exportados:
 *  - <NortaAcademyIcon />   → ícone quadrado (favicon / mobile / avatar)
 *  - <Logo />               → versão horizontal com wordmark
 */

const BLACK = "#0F0F0F";
const RED = "#E53935";
const WHITE = "#FFFFFF";

/* -------------------------------------------------------------------------- */
/*  Ícone — agulha apontando para o norte                                     */
/* -------------------------------------------------------------------------- */

type IconProps = {
  size?: number;
  /** "dark" = fundo escuro (ícone com fundo preto sólido); "light" = inverte para tela branca */
  variant?: "dark" | "light";
  /** Se true, desenha um quadrado arredondado de fundo (modo app icon / favicon). */
  withBackdrop?: boolean;
  className?: string;
};

export function NortaAcademyIcon({
  size = 32,
  variant = "dark",
  withBackdrop = true,
  className = "",
}: IconProps) {
  const bg = variant === "light" ? WHITE : BLACK;
  const fg = variant === "light" ? BLACK : WHITE;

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
        <rect width="64" height="64" rx="14" fill={bg} />
      )}

      {/* Agulha norte (triângulo vermelho) */}
      <path d="M 32 10 L 42 34 L 32 28 Z" fill={RED} />
      {/* Agulha sul (triângulo claro) */}
      <path d="M 32 54 L 22 30 L 32 36 Z" fill={fg} opacity="0.85" />
      {/* Eixo central */}
      <circle cx="32" cy="32" r="2.2" fill={fg} />

      {/* Marcadores cardinais (N / S / L / O) */}
      <circle cx="32" cy="6" r="1.4" fill={RED} />
      <circle cx="32" cy="58" r="1" fill={fg} opacity="0.55" />
      <circle cx="6" cy="32" r="1" fill={fg} opacity="0.55" />
      <circle cx="58" cy="32" r="1" fill={fg} opacity="0.55" />
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/*  Logo horizontal (com wordmark)                                            */
/* -------------------------------------------------------------------------- */

type LogoProps = {
  className?: string;
  showTagline?: boolean;
  /** "dark" para fundos escuros (texto branco); "light" para fundos claros (texto preto) */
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
  const wordPrimary = variant === "light" ? BLACK : WHITE;
  const accent = RED;
  const lineColor = variant === "light" ? BLACK : WHITE;

  return (
    <Link
      to="/"
      className={`flex items-center gap-3 shrink-0 min-w-0 ${className}`}
      aria-label="Norta Academy — Página inicial"
    >
      <NortaAcademyIcon size={iconSize} variant={variant} />

      {!iconOnly && (
        <span className="flex flex-col leading-none">
          <span
            className="font-display flex items-baseline gap-1"
            style={{
              fontWeight: 700,
              letterSpacing: "0.14em",
              fontSize: "1.05rem",
            }}
          >
            <span style={{ color: wordPrimary }}>NORTA</span>
            <span
              style={{
                color: wordPrimary,
                opacity: 0.65,
                fontWeight: 300,
                letterSpacing: "0.18em",
                marginLeft: 2,
              }}
            >
              ACADEMY
            </span>
            <span
              aria-hidden="true"
              className="inline-block"
              style={{
                width: 5,
                height: 5,
                borderRadius: 9999,
                background: accent,
                transform: "translateY(-2px)",
                marginLeft: 2,
              }}
            />
          </span>
          {showTagline && (
            <>
              <span
                aria-hidden="true"
                className="mt-1.5 block h-px w-full"
                style={{ background: lineColor, opacity: 0.2 }}
              />
              <span
                className="mt-1.5 text-[9px] uppercase"
                style={{
                  color: wordPrimary,
                  opacity: 0.6,
                  letterSpacing: "0.4em",
                  fontWeight: 500,
                }}
              >
                Direção para a Aprovação
              </span>
            </>
          )}
        </span>
      )}
    </Link>
  );
}

/* Compat: aliases mantidos para não quebrar imports existentes. */
export const NortaIcon = NortaAcademyIcon;
export const BomEstudoIcon = NortaAcademyIcon;
