import { Link } from "@tanstack/react-router";
import { Logo } from "@/components/Logo";

const linkClass =
  "uppercase tracking-[0.2em] text-[11px] text-muted-foreground hover:text-foreground transition-colors";

export function Footer() {
  return (
    <footer
      id="site-footer"
      role="contentinfo"
      aria-label="Rodapé do site"
      className="border-t border-border bg-[var(--background-2)] mt-24"
    >
      <div className="max-w-7xl mx-auto px-6 sm:px-12 py-14 grid md:grid-cols-[1.2fr_2fr_1fr] gap-10 items-start">
        <div className="flex flex-col gap-5">
          <Logo />
          <p className="text-sm text-muted-foreground italic font-light max-w-xs">
            “Você sabe para onde vai.”
          </p>
        </div>

        <nav aria-label="Rodapé" className="flex flex-wrap gap-x-8 gap-y-3 md:justify-center">
          <Link to="/dashboard" className={linkClass}>Dashboard</Link>
          <Link to="/simulados" className={linkClass}>Simulados</Link>
          <Link to="/ranking" className={linkClass}>Ranking</Link>
          <Link to="/premium" className={linkClass}>Premium</Link>
          <Link to="/comunidade" className={linkClass}>Comunidade</Link>
        </nav>

        <div className="flex md:justify-end">
          <span className="uppercase tracking-[0.2em] text-[11px] text-muted-foreground">
            © 2026 Norta. Feito para quem vai passar.
          </span>
        </div>
      </div>
    </footer>
  );
}
