import { createFileRoute, Link } from "@tanstack/react-router";
import { ShieldOff, ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/unauthorized")({
  component: UnauthorizedPage,
  head: () => ({
    meta: [
      { title: "Acesso negado · Norta Academy" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function UnauthorizedPage() {
  return (
    <main className="min-h-screen bg-[#070A14] text-white grid place-items-center px-6">
      <div className="max-w-md w-full text-center space-y-6">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-red-500/10 border border-red-500/30 grid place-items-center">
          <ShieldOff className="w-8 h-8 text-red-400" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-display font-bold">Acesso negado</h1>
          <p className="text-sm text-white/60">
            Você não tem permissão para acessar esta área. Se acredita que isso é
            um engano, entre em contato com um administrador.
          </p>
        </div>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/10 text-sm font-medium transition"
        >
          <ArrowLeft className="w-4 h-4" /> Voltar ao painel
        </Link>
      </div>
    </main>
  );
}
