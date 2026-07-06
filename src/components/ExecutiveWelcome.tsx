import { useEffect, useState } from "react";
import { Crown, Megaphone, X, Sparkles, Users, MegaphoneIcon } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useRoles } from "@/hooks/useRoles";
import { useAuth } from "@/hooks/useAuth";

/**
 * Banner de boas-vindas para cargos executivos (CEO/CMO).
 * Aparece uma vez por sessão ao entrar na área administrativa.
 */
export function ExecutiveWelcome() {
  const { primary, loading } = useRoles();
  const { user } = useAuth();
  const [visible, setVisible] = useState(false);

  const isExecutive = primary === "super_admin" || primary === "admin";
  const storageKey = `norta:welcome-shown:${user?.id ?? "anon"}`;

  useEffect(() => {
    if (loading || !isExecutive || !user) return;
    if (sessionStorage.getItem(storageKey)) return;
    setVisible(true);
  }, [loading, isExecutive, user, storageKey]);

  if (!visible || !isExecutive) return null;

  const isCEO = primary === "super_admin";
  const roleLabel = isCEO ? "CEO" : "CMO";
  const roleFull = isCEO
    ? "Chief Executive Officer"
    : "Chief Marketing Officer";
  const Icon = isCEO ? Crown : Megaphone;
  const accent = isCEO ? "from-amber-400/30 to-fuchsia-500/20" : "from-fuchsia-400/30 to-blue-500/20";
  const iconColor = isCEO ? "text-amber-300" : "text-fuchsia-300";
  const name =
    user?.user_metadata?.display_name ||
    user?.email?.split("@")[0] ||
    "executivo";

  const close = () => {
    sessionStorage.setItem(storageKey, "1");
    setVisible(false);
  };

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br ${accent} p-6 animate-in fade-in slide-in-from-top-2 duration-500`}
    >
      <button
        onClick={close}
        className="absolute top-3 right-3 p-1.5 rounded-md text-white/60 hover:text-white hover:bg-white/10 transition"
        aria-label="Fechar boas-vindas"
      >
        <X className="w-4 h-4" />
      </button>

      <div className="flex items-start gap-4">
        <div className="w-14 h-14 rounded-xl bg-white/[0.08] border border-white/10 grid place-items-center shrink-0">
          <Icon className={`w-6 h-6 ${iconColor}`} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-[10px] tracking-[0.25em] font-bold text-white/60">
            <Sparkles className="w-3 h-3" /> ACESSO EXECUTIVO · {roleLabel}
          </div>
          <h2 className="mt-1 text-2xl font-black text-white capitalize">
            Bem-vindo(a), {name}!
          </h2>
          <p className="mt-1 text-sm text-white/70 max-w-2xl">
            {isCEO
              ? "Você está no comando total da plataforma como CEO. Todas as áreas, métricas e configurações estão à sua disposição."
              : "Como CMO, você tem acesso completo às operações de marketing: campanhas, funis, criativos, analytics e relatórios."}
          </p>
          <div className="mt-4 flex items-center gap-2">
            <Link
              to={isCEO ? "/admin/usuarios" : "/admin/marketing"}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/20 transition"
            >
              {isCEO ? <Users className="w-3.5 h-3.5" /> : <MegaphoneIcon className="w-3.5 h-3.5" />}
              {isCEO ? "Gerenciar Usuários" : "Hub de Marketing"}
            </Link>
          </div>
          <div className="mt-2 text-[11px] text-white/50">{roleFull}</div>
        </div>
      </div>
    </div>
  );
}
