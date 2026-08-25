import { Link } from "@tanstack/react-router";
import { ProvazIcon } from "@/components/Logo";
import { resetCookieConsent } from "@/lib/cookie-consent";

export function Footer() {
  return (
    <footer
      id="site-footer"
      role="contentinfo"
      aria-label="Rodapé do site"
      className="border-t border-border/50 bg-muted/30 mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid md:grid-cols-4 gap-8">
        <div>
          <div className="flex items-center gap-3 mb-3">
            <ProvazIcon size={44} imgClassName="!w-11 !h-11 md:!w-12 md:!h-12" />
            <span
              className="font-display tracking-[0.18em] text-foreground"
              style={{ fontWeight: 700 }}
            >
              PROVAZ <span className="opacity-60 font-light">Pro</span>
            </span>
          </div>
          <p className="text-sm text-muted-foreground">
            Estude com estratégia. Evolua. Passe. Plataforma premium de alta performance para ENEM,
            vestibulares e concursos.
          </p>
        </div>

        <div>
          <h4 className="font-semibold mb-3">Produto</h4>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>Diagnóstico</li>
            <li>Plano personalizado</li>
            <li>Simulados</li>
            <li>Ranking</li>
          </ul>
        </div>
        <div>
          <h4 className="font-semibold mb-3">Recursos</h4>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>Blog</li>
            <li>Comunidade</li>
            <li>Suporte</li>
            <li>FAQ</li>
          </ul>
        </div>
        <div>
          <h4 className="font-semibold mb-3">Legal</h4>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>
              <Link to="/termos" className="hover:text-primary transition-colors">
                Termos
              </Link>
            </li>
            <li>
              <Link to="/privacidade" className="hover:text-primary transition-colors">
                Privacidade
              </Link>
            </li>
            <li>
              <button
                type="button"
                onClick={resetCookieConsent}
                className="hover:text-primary transition-colors"
              >
                Preferências de cookies
              </button>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border/50 py-6 text-center text-sm text-muted-foreground">
        © 2026 PROVAZ. Estude com estratégia. Evolua. Passe.
      </div>
    </footer>
  );
}
