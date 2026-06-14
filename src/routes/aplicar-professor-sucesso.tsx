import { createFileRoute, Link } from "@tanstack/react-router";
import { GraduationCap, CheckCircle2, ArrowLeft, Clock, Home } from "lucide-react";

export const Route = createFileRoute("/aplicar-professor-sucesso")({
  component: SucessoPage,
  head: () => ({
    meta: [
      { title: "Solicitação Enviada · Norta Academy" },
      {
        name: "description",
        content:
          "Sua solicitação para ser professor na Norta Academy foi enviada com sucesso. Nossa equipe analisará seus dados em até 7 dias úteis.",
      },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function SucessoPage() {
  return (
    <main className="min-h-screen bg-[#070A14] text-white flex flex-col items-center justify-center px-4 py-12">
      <div className="max-w-xl w-full text-center space-y-8">
        {/* Ícone de sucesso */}
        <div className="mx-auto w-20 h-20 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-emerald-500/5 border border-emerald-500/30 flex items-center justify-center">
          <CheckCircle2 className="w-10 h-10 text-emerald-400" />
        </div>

        {/* Título */}
        <div className="space-y-3">
          <div className="text-[11px] tracking-[0.25em] text-white/40 font-bold uppercase">
            Solicitação Recebida
          </div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold">
            Solicitação enviada com sucesso!
          </h1>
        </div>

        {/* Mensagem principal */}
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-6 sm:p-8">
          <p className="text-sm sm:text-base text-white/70 leading-relaxed">
            Nossa equipe analisará seus dados e retornará uma resposta em até{" "}
            <strong className="text-white">7 dias úteis</strong>.
          </p>
          <p className="text-sm sm:text-base text-white/70 leading-relaxed mt-3">
            Agradecemos pelo interesse em fazer parte da{" "}
            <strong className="text-fuchsia-400">Norta Academy</strong>.
          </p>
        </div>

        {/* Informações úteis */}
        <div className="grid sm:grid-cols-2 gap-3 text-left">
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 flex items-start gap-3">
            <Clock className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold">Prazo de análise</div>
              <div className="text-xs text-white/50 mt-0.5">Até 7 dias úteis</div>
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 flex items-start gap-3">
            <GraduationCap className="w-5 h-5 text-fuchsia-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold">Próximos passos</div>
              <div className="text-xs text-white/50 mt-0.5">
                Você será notificado por e-mail
              </div>
            </div>
          </div>
        </div>

        {/* Botões */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-4">
          <Link
            to="/aplicar-professor"
            className="inline-flex items-center gap-2 w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-fuchsia-500 to-violet-500 font-semibold text-sm shadow-lg shadow-fuchsia-500/20 hover:opacity-90 transition text-center justify-center"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar ao formulário
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-2 w-full sm:w-auto px-6 py-3 rounded-xl border border-white/10 bg-white/[0.03] font-semibold text-sm hover:bg-white/[0.06] transition text-center justify-center"
          >
            <Home className="w-4 h-4" />
            Ir para a página inicial
          </Link>
        </div>
      </div>
    </main>
  );
}
