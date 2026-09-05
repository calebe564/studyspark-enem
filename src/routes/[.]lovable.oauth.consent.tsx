import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { ShieldCheck, Loader2 } from "lucide-react";

export const Route = createFileRoute("/.lovable/oauth/consent")({
  component: ConsentPage,
  errorComponent: ({ error }) => (
    <div className="min-h-screen flex items-center justify-center p-6 text-center">
      <p className="text-sm text-muted-foreground">
        Não foi possível carregar a autorização. {String(error)}
      </p>
    </div>
  ),
});

type AuthorizationDetails = {
  client?: { name?: string; client_name?: string; redirect_uri?: string } | null;
  scope?: string | null;
  redirect_url?: string | null;
  redirect_to?: string | null;
};

type OAuthNamespace = {
  getAuthorizationDetails: (
    id: string,
  ) => Promise<{ data: AuthorizationDetails | null; error: { message: string } | null }>;
  approveAuthorization: (
    id: string,
  ) => Promise<{ data: AuthorizationDetails | null; error: { message: string } | null }>;
  denyAuthorization: (
    id: string,
  ) => Promise<{ data: AuthorizationDetails | null; error: { message: string } | null }>;
};

function oauthApi(): OAuthNamespace {
  return (supabase.auth as unknown as { oauth: OAuthNamespace }).oauth;
}

const SCOPE_LABEL: Record<string, string> = {
  openid: "Confirmar sua identidade na PROVAZ",
  email: "Ver seu endereço de e-mail",
  profile: "Ver seu nome e foto de perfil",
};

function ConsentPage() {
  const [authorizationId, setAuthorizationId] = useState<string | null>(null);
  const [details, setDetails] = useState<AuthorizationDetails | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<"approve" | "deny" | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const url = new URL(window.location.href);
      const id = url.searchParams.get("authorization_id");
      if (!id) {
        if (active) {
          setErrorMessage("Link de autorização inválido ou expirado.");
          setLoading(false);
        }
        return;
      }
      if (active) setAuthorizationId(id);

      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        // Preserva a URL completa para voltar aqui depois de entrar ou criar conta.
        window.location.href = `/auth?redirect=${encodeURIComponent(
          url.pathname + url.search,
        )}`;
        return;
      }
      if (active) setEmail(sessionData.session.user.email ?? null);

      const { data, error } = await oauthApi().getAuthorizationDetails(id);
      if (!active) return;
      if (error) {
        setErrorMessage(error.message);
        setLoading(false);
        return;
      }
      const immediate = data?.redirect_url ?? data?.redirect_to;
      if (immediate && !data?.client) {
        window.location.href = immediate;
        return;
      }
      setDetails(data);
      setLoading(false);
    })().catch((err) => {
      if (!active) return;
      setErrorMessage(err instanceof Error ? err.message : "Erro inesperado.");
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const decide = async (action: "approve" | "deny") => {
    if (!authorizationId || working) return;
    setWorking(action);
    setErrorMessage(null);
    try {
      const api = oauthApi();
      const { data, error } =
        action === "approve"
          ? await api.approveAuthorization(authorizationId)
          : await api.denyAuthorization(authorizationId);
      if (error) {
        setErrorMessage(error.message);
        setWorking(null);
        return;
      }
      const target = data?.redirect_url ?? data?.redirect_to;
      if (target) {
        window.location.href = target;
        return;
      }
      setErrorMessage("A autorização foi registrada, mas o aplicativo não informou o retorno.");
      setWorking(null);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Erro inesperado.");
      setWorking(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="w-4 h-4 animate-spin" /> Carregando autorização…
      </div>
    );
  }

  const clientName =
    details?.client?.name ?? details?.client?.client_name ?? "Aplicativo externo";
  const scopes = (details?.scope ?? "").split(/\s+/).filter(Boolean);

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md rounded-2xl border bg-card shadow-lg p-6 sm:p-8 space-y-5">
        <div className="flex items-center justify-between">
          <Logo iconSize={32} />
          <ShieldCheck className="w-5 h-5 text-primary" />
        </div>

        {errorMessage && !details ? (
          <div className="space-y-4">
            <h1 className="text-lg font-bold">Não foi possível continuar</h1>
            <p className="text-sm text-muted-foreground">{errorMessage}</p>
            <Button asChild variant="outline" className="w-full">
              <Link to="/">Voltar para a PROVAZ</Link>
            </Button>
          </div>
        ) : (
          <>
            <div>
              <h1 className="text-xl font-bold">Conectar {clientName} à PROVAZ</h1>
              <p className="text-sm text-muted-foreground mt-1">
                {clientName} poderá usar a PROVAZ como você enquanto estiver conectado.
              </p>
            </div>

            {email && (
              <p className="text-xs text-muted-foreground">
                Conectado como <span className="font-medium text-foreground">{email}</span>
              </p>
            )}

            {details?.client?.redirect_uri && (
              <p className="text-xs text-muted-foreground break-all">
                Retorno para: <span className="font-mono">{details.client.redirect_uri}</span>
              </p>
            )}

            {scopes.length > 0 && (
              <ul className="space-y-1.5 text-sm">
                {scopes.map((s) => (
                  <li key={s} className="flex items-start gap-2">
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                    <span>{SCOPE_LABEL[s] ?? `Permissão adicional solicitada: ${s}`}</span>
                  </li>
                ))}
              </ul>
            )}

            <p className="text-xs text-muted-foreground">
              Isto não ignora as permissões nem as regras de acesso da PROVAZ.
            </p>

            {errorMessage && <p className="text-sm text-destructive">{errorMessage}</p>}

            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <Button
                className="flex-1"
                onClick={() => void decide("approve")}
                disabled={working !== null}
              >
                {working === "approve" ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  "Autorizar"
                )}
              </Button>
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => void decide("deny")}
                disabled={working !== null}
              >
                {working === "deny" ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  "Cancelar conexão"
                )}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
