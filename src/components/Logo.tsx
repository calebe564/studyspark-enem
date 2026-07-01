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
};

export function NortaAcademyIcon({ size = 32, className = "" }: IconProps) {
  return (
    <img
      src={LOGO_URL}
      alt="Norta"
      width={size}
      height={size}
      className={`rounded-full ${className}`}
      style={{ objectFit: "cover", display: "block" }}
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
};

export function Logo({ className = "", iconSize = 36 }: LogoProps) {
  // Logo da marca já inclui o wordmark "Norta" — não adicionamos texto extra.
  // Proporção aproximada da imagem oficial: ~3.2:1 (largura:altura).
  const height = iconSize;
  const width = Math.round(iconSize * 3.2);

  return (
    <Link
      to="/"
      className={`flex items-center shrink-0 min-w-0 ${className}`}
      aria-label="Norta — Página inicial"
    >
      <img
        src={LOGO_URL}
        alt="Norta"
        width={width}
        height={height}
        style={{
          height,
          width: "auto",
          maxWidth: "100%",
          objectFit: "contain",
          display: "block",
        }}
        decoding="async"
      />
    </Link>
  );
}

export const NortaIcon = NortaAcademyIcon;
export const BomEstudoIcon = NortaAcademyIcon;
