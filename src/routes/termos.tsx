import { createFileRoute, Link } from "@tanstack/react-router";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Separator } from "@/components/ui/separator";

export const Route = createFileRoute("/termos")({
  head: () => ({
    meta: [
      { title: "Termos de Uso - PROVAZ" },
      {
        name: "description",
        content: "Termos de uso da plataforma PROVAZ. Direção para a Aprovação.",
      },
      { property: "og:title", content: "Termos de Uso — PROVAZ" },
      { property: "og:description", content: "Condições de uso, assinaturas e responsabilidades na plataforma de estudos PROVAZ." },
      { property: "og:url", content: "https://provazpro.com/termos" },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "canonical", href: "https://provazpro.com/termos" }],
  }),
  component: TermosPage,
});

function TermosPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1">
        <article className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
          <header className="mb-10">
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">Termos de Uso</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Última atualização: 10 de junho de 2026
            </p>
          </header>

          <section className="space-y-8 text-muted-foreground leading-relaxed">
            <div>
              <h2 className="text-lg font-semibold text-foreground mb-2">
                1. Aceitação dos Termos
              </h2>
              <p>
                Ao acessar e utilizar a plataforma{" "}
                <strong className="text-foreground">PROVAZ</strong>, você concorda em cumprir estes
                Termos de Uso e todas as leis e regulamentos aplicáveis. Se não concordar com alguma
                parte destes termos, não utilize nossos serviços.
              </p>
            </div>

            <Separator />

            <div>
              <h2 className="text-lg font-semibold text-foreground mb-2">
                2. Descrição do Serviço
              </h2>
              <p>
                A PROVAZ é uma plataforma premium de alta performance para preparação de ENEM,
                vestibulares e concursos. Oferecemos planos de estudo personalizados por IA,
                simulados, aulas ao vivo, comunidade de estudantes, sistema de ranking, conquistas e
                certificados digitais.
              </p>
            </div>

            <Separator />

            <div>
              <h2 className="text-lg font-semibold text-foreground mb-2">3. Cadastro e Conta</h2>
              <p>
                Para acessar determinados recursos, é necessário criar uma conta fornecendo
                informações verdadeiras, atualizadas e completas. Você é responsável por manter a
                confidencialidade de sua senha e por todas as atividades que ocorram sob sua conta.
              </p>
            </div>

            <Separator />

            <div>
              <h2 className="text-lg font-semibold text-foreground mb-2">4. Planos e Pagamentos</h2>
              <p>
                Alguns recursos da plataforma são disponibilizados mediante assinatura paga. Os
                valores, periodicidades e formas de pagamento são apresentados na página de planos.
                A PROVAZ utiliza o Stripe para processamento seguro de pagamentos. Não armazenamos
                dados de cartão de crédito em nossos servidores.
              </p>
              <p className="mt-2">
                O cancelamento pode ser solicitado a qualquer momento através da área do assinante.
                Acesso continua até o final do período já pago.
              </p>
            </div>

            <Separator />

            <div>
              <h2 className="text-lg font-semibold text-foreground mb-2">
                5. Propriedade Intelectual
              </h2>
              <p>
                Todo o conteúdo da plataforma - incluindo textos, vídeos, questões, design,
                logotipos, código-fonte e marca - é de propriedade da PROVAZ ou de seus
                licenciadores, protegido por leis de direitos autorais e propriedade industrial.
              </p>
              <p className="mt-2">
                É vedada a reprodução, distribuição, modificação ou criação de obras derivadas sem
                autorização expressa.
              </p>
            </div>

            <Separator />

            <div>
              <h2 className="text-lg font-semibold text-foreground mb-2">6. Conduta do Usuário</h2>
              <p>Ao utilizar a PROVAZ, você concorda em não:</p>
              <ul className="list-disc pl-5 mt-2 space-y-1">
                <li>Violar leis ou direitos de terceiros;</li>
                <li>Compartilhar credenciais de acesso;</li>
                <li>Utilizar scripts, bots ou qualquer mecanismo automatizado não autorizado;</li>
                <li>Publicar conteúdo ofensivo, discriminatório ou ilegal na comunidade;</li>
                <li>Tentar acessar áreas restritas da plataforma sem permissão.</li>
              </ul>
            </div>

            <Separator />

            <div>
              <h2 className="text-lg font-semibold text-foreground mb-2">7. Certificados</h2>
              <p>
                Certificados emitidos pela PROVAZ atestam a conclusão de cursos e trilhas dentro da
                plataforma. Não substituem certificações oficiais de órgãos reguladores e são
                válidos como comprovante de estudo autodidata.
              </p>
            </div>

            <Separator />

            <div>
              <h2 className="text-lg font-semibold text-foreground mb-2">
                8. Limitação de Responsabilidade
              </h2>
              <p>
                A PROVAZ se esforça para manter a plataforma disponível e os conteúdos atualizados,
                mas não garante resultados específicos em exames ou concursos. O desempenho depende
                do esforço individual de cada estudante.
              </p>
              <p className="mt-2">
                Em nenhuma hipótese seremos responsáveis por danos indiretos, incidentais ou
                consequenciais.
              </p>
            </div>

            <Separator />

            <div>
              <h2 className="text-lg font-semibold text-foreground mb-2">9. Modificações</h2>
              <p>
                Podemos atualizar estes Termos de Uso periodicamente. Alterações significativas
                serão comunicadas por e-mail ou notificação na plataforma. O uso continuado após
                mudanças implica aceitação dos novos termos.
              </p>
            </div>

            <Separator />

            <div>
              <h2 className="text-lg font-semibold text-foreground mb-2">
                10. Uso por Menores de Idade
              </h2>
              <p>
                A PROVAZ é voltada à preparação para o ENEM, vestibulares e concursos, e reconhece
                que grande parte de seus usuários são estudantes menores de 18 anos. O cadastro e
                uso da plataforma por menores de idade deve ser feito com o consentimento e
                supervisão de um pai, mãe ou responsável legal, que assume a responsabilidade pela
                veracidade dos dados informados e pela adequação do uso da plataforma pelo menor.
              </p>
              <p className="mt-2">
                Pais ou responsáveis podem, a qualquer momento, solicitar informações sobre os dados
                tratados referentes ao menor, bem como requerer a correção ou exclusão desses dados,
                conforme descrito em nossa Política de Privacidade.
              </p>
            </div>

            <Separator />

            <div>
              <h2 className="text-lg font-semibold text-foreground mb-2">11. Contato</h2>
              <p>
                Dúvidas sobre estes Termos de Uso podem ser enviadas para nossa equipe de suporte
                através da página de contato ou pelo e-mail de atendimento disponível na plataforma.
              </p>
            </div>
          </section>

          <div className="mt-12 text-center">
            <Link
              to="/"
              className="inline-flex items-center justify-center rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Voltar para a página inicial
            </Link>
          </div>
        </article>
      </main>
      <Footer />
    </div>
  );
}
