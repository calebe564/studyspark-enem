import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Cookie } from "lucide-react";
import {
  getCookieConsent,
  setCookieConsent,
} from "@/lib/cookie-consent";

export function CookieConsentBanner() {
  // Começa oculto para evitar flash/mismatch de hidratação; decide após montar.
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(getCookieConsent() === null);
  }, []);

  if (!visible) return null;

  const handle = (choice: "accepted" | "rejected") => {
    setCookieConsent(choice);
    setVisible(false);
  };

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Consentimento de cookies"
      className="fixed inset-x-0 bottom-0 z-[90] p-3 sm:p-4"
    >
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-2xl sm:flex-row sm:items-center sm:gap-4">
        <div className="flex items-start gap-3 flex-1">
          <Cookie className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          <p className="text-sm text-muted-foreground">
            Usamos cookies essenciais para a plataforma funcionar e, com sua
            permissão, cookies de análise para melhorar sua experiência.
            Só coletamos dados após você aceitar. Saiba mais na nossa{" "}
            <Link to="/privacidade" className="underline underline-offset-2 text-foreground">
              Política de Privacidade
            </Link>
            .
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => handle("rejected")}
            className="rounded-xl border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
          >
            Recusar
          </button>
          <button
            type="button"
            onClick={() => handle("accepted")}
            className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            Aceitar cookies
          </button>
        </div>
      </div>
    </div>
  );
}
