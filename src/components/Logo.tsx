import { Link } from "@tanstack/react-router";

/**
 * NORTA — Brand marks.
 *
 * Icon: a geometric, thin-stroke "N" overlayed on faint cartesian axes,
 * with a prominent gold "north point" at the top of the vertical axis.
 *
 * Variants exported here:
 *   1. <Logo />               horizontal lockup (navbar) — icon left, wordmark right
 *   2. <LogoStacked />        stacked (login / hero) — icon above, wordmark below
 *   3. <NortaIcon />          icon-only (favicon / app icon)
 *   Light variant via `variant="light"` for light surfaces.
 */

const GOLD = "#c9a96e";
const GOLD_LIGHT = "#e8c97e";
const DARK_INK = "#1a1714";

type Variant = "dark" | "light";

type NortaIconProps = {
  size?: number;
  variant?: Variant;
  className?: string;
};

export function NortaIcon({ size = 32, variant = "dark", className = "" }: NortaIconProps) {
  const strokeColor = variant === "light" ? DARK_INK : GOLD;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={className}
      aria-hidden="true"
      role="img"
    >
      {/* Cartesian axes — very subtle */}
      <line x1="4"  y1="24" x2="44" y2="24" stroke={GOLD} strokeWidth="0.6" opacity="0.18" strokeLinecap="round" />
      <line x1="24" y1="4"  x2="24" y2="44" stroke={GOLD} strokeWidth="0.6" opacity="0.18" strokeLinecap="round" />

      {/* Minor axis endpoints — left, right, bottom */}
      <circle cx="4"  cy="24" r="2" fill={GOLD} opacity="0.32" />
      <circle cx="44" cy="24" r="2" fill={GOLD} opacity="0.32" />
      <circle cx="24" cy="44" r="2" fill={GOLD} opacity="0.32" />

      {/* The geometric N — thin strokes */}
      <path
        d="M 12 36 L 12 12 L 36 36 L 36 12"
        stroke={strokeColor}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />

      {/* Top vertices of the N */}
      <circle cx="12" cy="12" r="3.8" fill={GOLD} />
      <circle cx="36" cy="12" r="3.8" fill={GOLD} />

      {/* The North Point — hero element at top of vertical axis */}
      <circle cx="24" cy="4" r="6.5" fill={GOLD_LIGHT} />
      <circle cx="24" cy="4" r="6.5" fill={GOLD} opacity="0.55" />
    </svg>
  );
}

type WordmarkProps = {
  variant?: Variant;
  showTagline?: boolean;
  size?: "sm" | "md" | "lg";
  align?: "left" | "center";
};

function Wordmark({
  variant = "dark",
  showTagline = true,
  size = "md",
  align = "left",
}: WordmarkProps) {
  const color = variant === "light" ? DARK_INK : GOLD;
  const fontSize = size === "lg" ? 22 : size === "sm" ? 13 : 16;
  const tagSize = size === "lg" ? 12 : size === "sm" ? 9 : 11;
  const tracking = size === "lg" ? "0.32em" : "0.2em";

  return (
    <span
      className="flex flex-col leading-none"
      style={{ alignItems: align === "center" ? "center" : "flex-start" }}
    >
      <span
        className="font-body"
        style={{
          color,
          fontWeight: 200,
          letterSpacing: tracking,
          fontSize,
          textTransform: "uppercase",
        }}
      >
        NORTA
      </span>

      {showTagline && (
        <>
          <span
            aria-hidden="true"
            className="mt-2 block h-px"
            style={{
              background: color,
              opacity: 0.4,
              width: size === "lg" ? 200 : size === "sm" ? 90 : 130,
            }}
          />
          <span
            className="mt-2 uppercase"
            style={{
              color,
              opacity: 0.5,
              letterSpacing: "0.5em",
              fontSize: tagSize,
              fontWeight: 300,
            }}
          >
            Plataforma de Estudos
          </span>
        </>
      )}
    </span>
  );
}

type LogoProps = {
  className?: string;
  variant?: Variant;
  showTagline?: boolean;
  iconSize?: number;
  asLink?: boolean;
};

/** Horizontal lockup — navbar default. */
export function Logo({
  className = "",
  variant = "dark",
  showTagline = false,
  iconSize = 36,
  asLink = true,
}: LogoProps) {
  const Inner = (
    <span className={`flex items-center gap-3 shrink-0 min-w-0 ${className}`}>
      <NortaIcon size={iconSize} variant={variant} />
      <Wordmark variant={variant} showTagline={showTagline} size="md" />
    </span>
  );

  if (!asLink) return Inner;

  return (
    <Link to="/" aria-label="Norta — Página inicial" className="shrink-0">
      {Inner}
    </Link>
  );
}

/** Stacked lockup — login / hero. */
export function LogoStacked({
  className = "",
  variant = "dark",
  iconSize = 72,
}: LogoProps) {
  return (
    <div className={`flex flex-col items-center gap-5 ${className}`}>
      <NortaIcon size={iconSize} variant={variant} />
      <Wordmark variant={variant} showTagline size="lg" align="center" />
    </div>
  );
}
