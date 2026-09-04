import { Link } from "@tanstack/react-router";
import provazIcon from "@/assets/provaz-icon.png.asset.json";
import provazLogoFull from "@/assets/provaz-logo-full.png.asset.json";
import provazLogoDark from "@/assets/provaz-logo-dark.png";
import { useTheme } from "@/hooks/useTheme";

/**
 * PROVAZ - Marca oficial.
 *
 * Versões:
 * - provaz-icon.png       : ícone/avatar (tique roxo + triângulo laranja, quadrado)
 * - provaz-logo-full.png  : logo completa oficial, usada no modo claro (ícone + wordmark PROVAZ PRO)
 * - provaz-logo-dark.png  : variação da logo para o modo escuro (wordmark branco, fundo transparente)
 */

const ICON_URL = provazIcon.url;
const LOGO_FULL_URL = provazLogoFull.url;
const LOGO_DARK_URL = provazLogoDark;

type IconProps = {
  size?: number;
  className?: string;
  imgClassName?: string;
};

/** Ícone circular (avatar / sidebar / splash). */
export function ProvazIcon({ size = 32, className = "", imgClassName = "" }: IconProps) {
  return (
    <img
      src={ICON_URL}
      alt="PROVAZ"
      width={size}
      height={size}
      className={`rounded-full animate-logo-pop transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:scale-110 active:scale-95 hover:shadow-glow ${className} ${imgClassName}`}
      style={{ objectFit: "cover", display: "block", background: "#FFFFFF" }}
      decoding="async"
    />
  );
}

type LogoProps = {
  className?: string;
  iconSize?: number;
  showTagline?: boolean;
  variant?: "dark" | "light";
  iconOnly?: boolean;
  imgClassName?: string;
};

export function Logo({
  className = "",
  iconSize = 36,
  imgClassName = "",
  iconOnly = false,
}: LogoProps) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const hasHeightClass = /(?:^|\s)!?h-\[?\d/.test(imgClassName);
  const src = iconOnly ? ICON_URL : isDark ? LOGO_DARK_URL : LOGO_FULL_URL;
  // A logo dark tem wordmark mais "compacto" (menos espaço em branco interno)
  // e proporção mais alongada. Reduzimos a altura para que a área visual
  // fique equivalente à versão clara.
  const effectiveHeight = isDark && !iconOnly ? Math.round(iconSize * 0.66) : iconSize;
  return (
    <Link
      to="/"
      className={`flex items-center shrink-0 min-w-0 ${className}`}
      aria-label="PROVAZ - Página inicial"
    >
      <img
        key={src}
        src={src}
        alt="PROVAZ"
        className={`animate-logo-pop transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:scale-105 active:scale-95 ${iconOnly ? "rounded-full" : ""} ${imgClassName}`}
        style={{
          ...(hasHeightClass ? {} : { height: effectiveHeight }),
          width: "auto",
          objectFit: "contain",
          display: "block",
        }}
        decoding="async"
      />
    </Link>
  );
}

// Aliases de compatibilidade - mantidos para não quebrar imports existentes.
export const PROVAZIcon = ProvazIcon;
export const NortaIcon = ProvazIcon;
export const BomEstudoIcon = ProvazIcon;
