import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { AlertTriangle, Trash2, XCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { getStripeEnvironment } from "@/lib/stripe";
import {
  getMyAccountState,
  cancelMySubscription,
  deleteMyAccount,
} from "@/lib/account-self.functions";

/**
 * "Zona de risco" da conta: cancelar assinatura (ao fim do período) e excluir
 * a conta (irreversível). Compartilhada entre as áreas de aluno, professor,
 * escola e admin. A regra de bloqueio (ex.: admins) vem do servidor.
 */
export function AccountDangerZone() {
  const environment = getStripeEnvironment();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fetchState = useServerFn(getMyAccountState);
  const callCancel = useServerFn(cancelMySubscription);
  const callDelete = useServerFn(deleteMyAccount);

  const { data: state, isLoading, refetch } = useQuery({
    queryKey: ["my-account-state", environment],
    queryFn: () => fetchState({ data: { environment } }),
  });

  const [cancelBusy, setCancelBusy] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);

  const hasActiveSub =
    state?.hasStripeSubscription &&
    (state.status === "active" || state.status === "trialing") &&
    !state.cancelAtPeriodEnd;

  async function handleCancelSubscription() {
    setCancelBusy(true);
    try {
      const res = await callCancel({ data: { environment } });
      toast.success(
        res.alreadyScheduled
          ? "Sua assinatura já estava com cancelamento agendado."
          : "Assinatura cancelada. Você mantém o acesso até o fim do período já pago.",
      );
      await refetch();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível cancelar a assinatura");
    } finally {
      setCancelBusy(false);
    }
  }

  async function handleDeleteAccount() {
    setDeleteBusy(true);
    try {
      await callDelete({ data: { confirmEmail, environment } });
      await queryClient.cancelQueries();
      queryClient.clear();
      await supabase.auth.signOut();
      toast.success("Sua conta foi excluída. Sentiremos sua falta!");
      navigate({ to: "/", replace: true });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível excluir a conta");
      setDeleteBusy(false);
    }
  }

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground flex items-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin" /> Carregando dados da conta…
      </div>
    );
  }

  return (
    <section className="rounded-2xl border border-destructive/30 bg-card p-6 space-y-5">
      <div className="flex items-center gap-2">
        <AlertTriangle className="w-4 h-4 text-destructive" />
        <h2 className="font-display font-bold text-base">Zona de risco</h2>
      </div>

      {/* Cancelar assinatura */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between rounded-xl border border-border p-4">
        <div>
          <p className="text-sm font-semibold">Cancelar assinatura</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {state?.cancelAtPeriodEnd
              ? "Cancelamento já agendado — seu acesso termina no fim do período atual."
              : hasActiveSub
                ? "Você mantém o acesso até o fim do período já pago. Sem novas cobranças."
                : "Você não tem uma assinatura paga ativa no momento."}
          </p>
        </div>
        {hasActiveSub && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="sm" className="shrink-0" disabled={cancelBusy}>
                {cancelBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4" />}
                Cancelar assinatura
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Cancelar sua assinatura?</AlertDialogTitle>
                <AlertDialogDescription>
                  Você continuará com acesso completo até{" "}
                  {state?.currentPeriodEnd
                    ? new Date(state.currentPeriodEnd).toLocaleDateString("pt-BR")
                    : "o fim do período atual"}
                  . Depois disso, sua conta volta ao plano gratuito e não há novas cobranças.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Manter assinatura</AlertDialogCancel>
                <AlertDialogAction onClick={handleCancelSubscription}>
                  Sim, cancelar
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>

      {/* Excluir conta */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between rounded-xl border border-destructive/30 p-4">
        <div>
          <p className="text-sm font-semibold">Excluir minha conta</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {state?.canDelete
              ? "Apaga permanentemente sua conta, progresso e dados. Qualquer assinatura ativa é cancelada na hora. Essa ação não pode ser desfeita."
              : state?.blockedReason ?? "Esta conta não pode ser excluída por aqui."}
          </p>
        </div>
        {state?.canDelete && (
          <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="sm" className="shrink-0">
                <Trash2 className="w-4 h-4" />
                Excluir conta
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Excluir conta permanentemente?</AlertDialogTitle>
                <AlertDialogDescription>
                  Essa ação é irreversível: todo o seu progresso, conquistas e dados serão
                  apagados, e qualquer assinatura ativa será cancelada imediatamente.
                  Para confirmar, digite o e-mail da sua conta.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <Input
                type="email"
                placeholder="seu@email.com"
                value={confirmEmail}
                onChange={(e) => setConfirmEmail(e.target.value)}
                autoComplete="off"
              />
              <AlertDialogFooter>
                <AlertDialogCancel onClick={() => setConfirmEmail("")}>Voltar</AlertDialogCancel>
                <AlertDialogAction
                  disabled={deleteBusy || confirmEmail.trim().length < 5}
                  onClick={(e) => {
                    e.preventDefault();
                    handleDeleteAccount();
                  }}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  {deleteBusy ? "Excluindo…" : "Excluir definitivamente"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>
    </section>
  );
}
