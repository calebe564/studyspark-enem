import { Link } from "@tanstack/react-router";
import nortaLogoAsset from "@/assets/norta-logo.asset.json";
import nortaLogoOfficial from "@/assets/norta-logo-official.asset.json";

/**
 * NORTA — Marca oficial.
 *
 * A logo é uma imagem oficial (não recriada). Preservamos geometria,
 * cores (#FF3B30 / #FFFFFF / #0A0A0A) e proporções.
 *
 * Versões:
 * - norta-logo.asset.json : ícone redondo (avatar / sidebar / splash)
 * - norta-logo-official.asset.json : logo horizontal oficial com fundo branco
 */

const ICON_URL = nortaLogoAsset.url;
const LOGO_OFFICIAL_URL = nortaLogoOfficial.url;

type IconProps = {
  size?: number;
  className?: string;
  imgClassName?: string;
};

export function NortaAcademyIcon({ size = 32, className = "", imgClassName = "" }: IconProps) {
  return (
    <img
      src={ICON_URL}
      alt="Norta"
      width={size}
      height={size}
      className={`rounded-full animate-logo-pop transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:scale-110 active:scale-95 hover:shadow-glow ${className} ${imgClassName}`}
      style={{ objectFit: "cover", display: "block" }}
      decoding="async"
    />
  );
}

type LogoProps = {
  className?: string;
  /** Altura em px da imagem da logo. */
  iconSize?: number;
  /** Mantido por compatibilidade — não usado. */
  showTagline?: boolean;
  variant?: "dark" | "light";
  iconOnly?: boolean;
  imgClassName?: string;
};

export function Logo({ className = "", iconSize = 36, imgClassName = "" }: LogoProps) {
  // Se imgClassName controla altura (h-*), não aplicamos altura inline
  // para permitir classes responsivas (ex.: "!h-10 sm:!h-12").
  const hasHeightClass = /(?:^|\s)!?h-\[?\d/.test(imgClassName);
  return (
    <Link
      to="/"
      className={`flex items-center shrink-0 min-w-0 ${className}`}
      aria-label="Norta — Página inicial"
    >
      <img
        src={LOGO_OFFICIAL_URL}
        alt="Norta"
        className={`animate-logo-pop transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:scale-105 active:scale-95 ${imgClassName}`}
        style={{
          ...(hasHeightClass ? {} : { height: iconSize }),
          width: "auto",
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
