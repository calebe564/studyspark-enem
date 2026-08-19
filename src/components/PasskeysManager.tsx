import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Fingerprint, Trash2, ShieldCheck } from "lucide-react";
import { startRegistration, browserSupportsWebAuthn } from "@simplewebauthn/browser";
import { useServerFn } from "@tanstack/react-start";
import {
  beginRegisterPasskey,
  finishRegisterPasskey,
  listMyPasskeys,
  deletePasskey,
} from "@/lib/passkeys.functions";
import { toast } from "sonner";

type Passkey = {
  id: string;
  device_label: string | null;
  created_at: string;
  last_used_at: string | null;
};

export function PasskeysManager() {
  const [list, setList] = useState<Passkey[]>([]);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState(false);

  const begin = useServerFn(beginRegisterPasskey);
  const finish = useServerFn(finishRegisterPasskey);
  const listFn = useServerFn(listMyPasskeys);
  const delFn = useServerFn(deletePasskey);

  const supported =
    typeof window !== "undefined" ? browserSupportsWebAuthn() : true;

  const refresh = async () => {
    setLoading(true);
    try {
      const r = await listFn();
      setList((r?.passkeys ?? []) as Passkey[]);
    } catch {
      /* noop */
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const add = async () => {
    setAdding(true);
    try {
      const options = await begin();
      const attestation = await startRegistration({ optionsJSON: options as any });
      const label =
        /iPhone|iPad/i.test(navigator.userAgent)
          ? "iPhone (Face/Touch ID)"
          : /Android/i.test(navigator.userAgent)
          ? "Android (Biometria)"
          : /Mac/i.test(navigator.userAgent)
          ? "Mac (Touch ID)"
          : /Windows/i.test(navigator.userAgent)
          ? "Windows Hello"
          : "Passkey";
      await finish({ data: { response: attestation, label } });
      toast.success("Passkey criada! Próximo login é só biometria ✨");
      refresh();
    } catch (err: any) {
      if (err?.name === "NotAllowedError") toast.error("Cadastro cancelado.");
      else toast.error(err?.message || "Falha ao criar passkey");
    } finally {
      setAdding(false);
    }
  };

  const remove = async (id: string) => {
    if (!confirm("Remover esta passkey?")) return;
    try {
      await delFn({ data: { id } });
      toast.success("Passkey removida");
      refresh();
    } catch (e: any) {
      toast.error(e?.message || "Erro ao remover");
    }
  };

  return (
    <Card className="p-6">
      <div className="flex items-start gap-3 mb-4">
        <div className="p-2 rounded-xl bg-primary/10">
          <ShieldCheck className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h3 className="font-semibold">Login biométrico (Passkeys)</h3>
          <p className="text-sm text-muted-foreground">
            Entre com Face ID, impressão digital ou Windows Hello - sem senha.
          </p>
        </div>
      </div>

      {!supported ? (
        <p className="text-sm text-muted-foreground">
          Seu navegador não suporta WebAuthn. Use Safari (iOS 16+), Chrome, Edge ou Firefox atualizado.
        </p>
      ) : (
        <>
          <Button onClick={add} disabled={adding} className="w-full mb-4">
            <Fingerprint className="w-4 h-4 mr-2" />
            {adding ? "Aguardando biometria..." : "Adicionar este dispositivo"}
          </Button>

          {loading ? (
            <p className="text-sm text-muted-foreground">Carregando...</p>
          ) : list.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              Nenhuma passkey cadastrada ainda.
            </p>
          ) : (
            <ul className="space-y-2">
              {list.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between rounded-xl border p-3"
                >
                  <div className="flex items-center gap-3">
                    <Fingerprint className="w-5 h-5 text-primary" />
                    <div>
                      <div className="font-medium text-sm">
                        {p.device_label || "Passkey"}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Criada em {new Date(p.created_at).toLocaleDateString("pt-BR")}
                        {p.last_used_at &&
                          ` · Última: ${new Date(p.last_used_at).toLocaleDateString("pt-BR")}`}
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => remove(p.id)}
                    aria-label="Remover passkey"
                  >
                    <Trash2 className="w-4 h-4 text-destructive" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Card>
  );
}
