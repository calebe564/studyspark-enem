import { createFileRoute, Link } from "@tanstack/react-router";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Separator } from "@/components/ui/separator";

export const Route = createFileRoute("/privacidade")({
  head: () => ({
    meta: [
      { title: "Política de Privacidade - PROVAZ" },
      {
        name: "description",
        content: "Política de privacidade da plataforma PROVAZ. Direção para a Aprovação.",
      },
      { property: "og:title", content: "Política de Privacidade — PROVAZ" },
      { property: "og:description", content: "Como o PROVAZ coleta, usa e protege os dados pessoais dos estudantes e professores da plataforma." },
      { property: "og:url", content: "https://provazpro.com/privacidade" },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "canonical", href: "https://provazpro.com/privacidade" }],
  }),
  component: PrivacidadePage,
});

function PrivacidadePage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1">
        <article className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
          <header className="mb-10">
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
              Política de Privacidade
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Última atualização: 10 de junho de 2026
            </p>
          </header>

          <section className="space-y-8 text-muted-foreground leading-relaxed">
            <div>
              <h2 className="text-lg font-semibold text-foreground mb-2">1. Introdução</h2>
              <p>
                A <strong className="text-foreground">PROVAZ</strong> valoriza sua privacidade. Esta
                política explica como coletamos, usamos, armazenamos e protegemos suas informações
                pessoais ao utilizar nossa plataforma de preparação para ENEM, vestibulares e
                concursos.
              </p>
            </div>

            <Separator />

            <div>
              <h2 className="text-lg font-semibold text-foreground mb-2">2. Dados que Coletamos</h2>
              <p>Podemos coletar os seguintes tipos de dados:</p>
              <ul className="list-disc pl-5 mt-2 space-y-1">
                <li>
                  <strong className="text-foreground">Dados de cadastro:</strong> nome, e-mail,
                  senha e informações opcionais do perfil;
                </li>
                <li>
                  <strong className="text-foreground">Dados de uso:</strong> progresso nos
                  simulados, trilhas de estudo, conquistas desbloqueadas, tempo de estudo e
                  interações com conteúdos;
                </li>
                <li>
                  <strong className="text-foreground">Dados técnicos:</strong> endereço IP, tipo de
                  navegador, dispositivo e sistema operacional;
                </li>
                <li>
                  <strong className="text-foreground">Dados de pagamento:</strong> processados de
                  forma segura pelo Stripe. Não armazenamos números de cartão.
                </li>
              </ul>
            </div>

            <Separator />

            <div>
              <h2 className="text-lg font-semibold text-foreground mb-2">
                3. Como Usamos seus Dados
              </h2>
              <p>Utilizamos as informações para:</p>
              <ul className="list-disc pl-5 mt-2 space-y-1">
                <li>Fornecer e personalizar os serviços da plataforma;</li>
                <li>Gerar planos de estudo adaptativos com auxílio de IA;</li>
                <li>Emitir certificados e relatórios de desempenho;</li>
                <li>
                  Enviar comunicações sobre sua conta, novos conteúdos e ofertas (quando
                  autorizado);
                </li>
                <li>Melhorar a segurança, funcionalidades e experiência do usuário.</li>
              </ul>
            </div>

            <Separator />

            <div>
              <h2 className="text-lg font-semibold text-foreground mb-2">
                4. Compartilhamento de Dados
              </h2>
              <p>Não vendemos seus dados pessoais. Compartilhamos informações apenas com:</p>
              <ul className="list-disc pl-5 mt-2 space-y-1">
                <li>
                  <strong className="text-foreground">Provedores de serviço:</strong> Stripe
                  (pagamentos), provedores de hospedagem e infraestrutura;
                </li>
                <li>
                  <strong className="text-foreground">Autoridades:</strong> quando exigido por lei
                  ou ordem judicial;
                </li>
                <li>
                  <strong className="text-foreground">Parceiros educacionais:</strong> apenas com
                  seu consentimento explícito.
                </li>
              </ul>
            </div>

            <Separator />

            <div>
              <h2 className="text-lg font-semibold text-foreground mb-2">5. Segurança</h2>
              <p>
                Adotamos medidas técnicas e administrativas para proteger seus dados contra acesso
                não autorizado, alteração, divulgação ou destruição. Utilizamos criptografia em
                trânsito (TLS/SSL) e armazenamento seguro. O acesso às informações é restrito a
                pessoas autorizadas.
              </p>
            </div>

            <Separator />

            <div>
              <h2 className="text-lg font-semibold text-foreground mb-2">
                6. Cookies e Tecnologias Similares
              </h2>
              <p>
                Utilizamos cookies e tecnologias de rastreamento para manter sua sessão, entender
                como você interage com a plataforma e personalizar sua experiência. Você pode
                gerenciar as preferências de cookies através das configurações do navegador.
              </p>
            </div>

            <Separator />

            <div>
              <h2 className="text-lg font-semibold text-foreground mb-2">7. Seus Direitos</h2>
              <p>De acordo com a LGPD, você tem o direito de:</p>
              <ul className="list-disc pl-5 mt-2 space-y-1">
                <li>Acessar seus dados pessoais;</li>
                <li>Corrigir informações incompletas ou desatualizadas;</li>
                <li>
                  Solicitar a exclusão de seus dados (exceto quando a lei exige a manutenção);
                </li>
                <li>Revogar consentimentos previamente fornecidos;</li>
                <li>Solicitar a portabilidade dos dados.</li>
              </ul>
              <p className="mt-2">
                Para exercer esses direitos, entre em contato pelo suporte da plataforma.
              </p>
            </div>

            <Separator />

            <div>
              <h2 className="text-lg font-semibold text-foreground mb-2">8. Retenção de Dados</h2>
              <p>
                Mantemos seus dados pelo tempo necessário para cumprir as finalidades descritas
                nesta política e para atender obrigações legais. Após o encerramento da conta,
                alguns dados podem ser mantidos em backups ou para fins de auditoria, por prazo
                limitado.
              </p>
            </div>

            <Separator />

            <div>
              <h2 className="text-lg font-semibold text-foreground mb-2">
                9. Alterações nesta Política
              </h2>
              <p>
                Podemos atualizar esta Política de Privacidade periodicamente. Notificaremos
                alterações materiais por e-mail ou notificação na plataforma. A data da última
                revisão é indicada no topo desta página.
              </p>
            </div>

            <Separator />

            <div>
              <h2 className="text-lg font-semibold text-foreground mb-2">
                10. Dados de Crianças e Adolescentes
              </h2>
              <p>
                Sabemos que muitos de nossos usuários são estudantes menores de 18 anos. Nesses
                casos, o tratamento de dados pessoais é realizado com base no melhor interesse do
                menor e, quando exigido pela LGPD, mediante consentimento específico e destacado de
                um dos pais ou responsável legal.
              </p>
              <p className="mt-2">
                Não coletamos deliberadamente mais dados de menores do que o necessário para a
                prestação do serviço educacional. Pais ou responsáveis podem entrar em contato a
                qualquer momento pelos canais de suporte para consultar, corrigir ou solicitar a
                exclusão dos dados pessoais de um menor sob sua responsabilidade.
              </p>
            </div>

            <Separator />

            <div>
              <h2 className="text-lg font-semibold text-foreground mb-2">11. Contato</h2>
              <p>
                Se tiver dúvidas sobre esta Política de Privacidade ou sobre como tratamos seus
                dados, entre em contato com nossa equipe através dos canais de suporte disponíveis
                na plataforma.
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
