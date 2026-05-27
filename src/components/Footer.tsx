import { NortaIcon } from "@/components/Logo";

export function Footer() {
  return (
    <footer id="site-footer" role="contentinfo" aria-label="Rodapé do site" className="border-t border-border/50 bg-muted/30 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid md:grid-cols-4 gap-8">
        <div>
          <div className="flex items-center gap-3 mb-3">
            <NortaIcon size={32} />
            <span className="font-display tracking-[0.2em] text-[#c9a96e]" style={{ fontWeight: 200 }}>
              NORTA
            </span>
          </div>
          <p className="text-sm text-muted-foreground">A plataforma de estudos que organiza a sua preparação para o ENEM.</p>
        </div>

        <div>
          <h4 className="font-semibold mb-3">Produto</h4>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>Diagnóstico</li><li>Plano personalizado</li><li>Simulados</li><li>Ranking</li>
          </ul>
        </div>
        <div>
          <h4 className="font-semibold mb-3">Recursos</h4>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>Blog</li><li>Comunidade</li><li>Suporte</li><li>FAQ</li>
          </ul>
        </div>
        <div>
          <h4 className="font-semibold mb-3">Legal</h4>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>Termos</li><li>Privacidade</li><li>Cookies</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border/50 py-6 text-center text-sm text-muted-foreground">
        © 2026 Norta. Feito com 💜 para você passar.
      </div>
    </footer>
  );
}
