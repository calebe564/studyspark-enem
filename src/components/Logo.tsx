import { Link } from "@tanstack/react-router";
import nortaLogoAsset from "@/assets/norta-logo.asset.json";

/**
 * NORTA — Marca oficial.
 *
 * A logo é uma imagem oficial (não recriada). Preservamos geometria,
 * cores (#FF3B30 / #FFFFFF / #0A0A0A) e proporções. Sem wordmark adicional.
 */

const LOGO_URL = nortaLogoAsset.url;

type IconProps = {
  size?: number;
  className?: string;
  imgClassName?: string;
};

export function NortaAcademyIcon({ size = 32, className = "", imgClassName = "" }: IconProps) {
  return (
    <img
      src={LOGO_URL}
      alt="Norta"
      width={size}
      height={size}
      className={`animate-logo-pop transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:scale-110 active:scale-95 ${className} ${imgClassName}`}
      style={{ objectFit: "contain", display: "block", background: "transparent" }}
      decoding="async"
    />
  );
}

type LogoProps = {
  className?: string;
  /** Altura em px da imagem da logo. */
  iconSize?: number;
  /** Mantido por compatibilidade — não usado (a logo já contém wordmark). */
  showTagline?: boolean;
  variant?: "dark" | "light";
  iconOnly?: boolean;
  imgClassName?: string;
};

export function Logo({ className = "", iconSize = 36, imgClassName = "" }: LogoProps) {
  // Logo redonda unificada — mesmo tratamento em sidebar, header e login.
  return (
    <Link
      to="/"
      className={`flex items-center shrink-0 min-w-0 ${className}`}
      aria-label="Norta — Página inicial"
    >
      <img
        src={LOGO_URL}
        alt="Norta"
        width={iconSize}
        height={iconSize}
        className={`animate-logo-pop transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:scale-110 active:scale-95 ${imgClassName}`}
        style={{
          height: iconSize,
          width: iconSize,
          objectFit: "contain",
          display: "block",
          background: "transparent",
        }}
        decoding="async"
      />
    </Link>
  );
}

export const NortaIcon = NortaAcademyIcon;
export const BomEstudoIcon = NortaAcademyIcon;
