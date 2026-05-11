import { GraduationCap } from "lucide-react";

export function Footer() {
  return (
    <footer id="site-footer" role="contentinfo" aria-label="Rodapé do site" className="border-t border-border/50 bg-muted/30 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid md:grid-cols-4 gap-8">
        <div>
          <div className="flex items-center gap-2 font-display font-bold mb-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-cta flex items-center justify-center">
              <GraduationCap className="w-4 h-4 text-white" />
            </div>
            Bom Estudo <span className="text-gradient">Enem</span>
          </div>
          <p className="text-sm text-muted-foreground">A plataforma gamificada que transforma a sua preparação para o ENEM.</p>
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
        © 2026 Bom Estudo Enem. Feito com 💜 para você passar.
      </div>
    </footer>
  );
}
