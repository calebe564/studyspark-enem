import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Fingerprint } from "lucide-react";
import { startAuthentication, browserSupportsWebAuthn } from "@simplewebauthn/browser";
import { useServerFn } from "@tanstack/react-start";
import { beginLoginPasskey, finishLoginPasskey } from "@/lib/passkeys.functions";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type Props = {
  email?: string;
  onSuccess?: () => void;
  iconOnly?: boolean;
};

export function PasskeySignInButton({ email, onSuccess, iconOnly }: Props) {
  const [loading, setLoading] = useState(false);
  const begin = useServerFn(beginLoginPasskey);
  const finish = useServerFn(finishLoginPasskey);

  if (typeof window !== "undefined" && !browserSupportsWebAuthn()) return null;

  const handle = async () => {
    setLoading(true);
    try {
      const options = await begin({ data: { email } });
      const assertion = await startAuthentication({ optionsJSON: options as any });
      const result = await finish({ data: { response: assertion } });
      if (!result?.tokenHash) throw new Error("Sem token de sessão");
      const { error } = await supabase.auth.verifyOtp({
        type: "magiclink",
        token_hash: result.tokenHash,
      });
      if (error) throw error;
      toast.success("Login biométrico concluído ✨");
      onSuccess?.();
    } catch (err: any) {
      if (err?.name === "NotAllowedError") {
        toast.error("Autenticação cancelada.");
      } else {
        toast.error(err?.message || "Falha no login biométrico");
      }
    } finally {
      setLoading(false);
    }
  };

  if (iconOnly) {
    return (
      <Button
        type="button"
        variant="outline"
        onClick={handle}
        disabled={loading}
        aria-label="Entrar com biometria / Passkey"
        title="Entrar com biometria / Passkey"
        className="w-full h-12 rounded-full"
      >
        <Fingerprint className="w-5 h-5" />
      </Button>
    );
  }

  return (
    <Button
      type="button"
      variant="outline"
      onClick={handle}
      disabled={loading}
      className="w-full h-11"
    >
      <Fingerprint className="w-4 h-4 mr-2" />
      {loading ? "Aguardando biometria..." : "Entrar com biometria / Passkey"}
    </Button>
  );
}
