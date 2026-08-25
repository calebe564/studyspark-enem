import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Cookie } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  getCookieConsent,
  setCookieConsent,
  onCookieConsentChange,
  type ConsentStatus,
} from "@/lib/cookie-consent";

export function CookieConsentBanner() {
  const [status, setStatus] = useState<ConsentStatus | null | "loading">("loading");

  useEffect(() => {
    setStatus(getCookieConsent());
    return onCookieConsentChange((s) => setStatus(s));
  }, []);

  if (status === "loading" || status === "accepted" || status === "rejected") return null;

  return (
    <div
      role="dialog"
      aria-label="Aviso de cookies"
      className="fixed inset-x-0 bottom-0 z-[100] p-3 sm:p-4"
    >
      <div className="max-w-3xl mx-auto rounded-2xl border bg-card shadow-lg p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex items-start gap-3 flex-1">
          <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <Cookie className="w-4 h-4" />
          </div>
          <p className="text-sm text-muted-foreground">
            Usamos cookies para melhorar sua experiência e entender como você usa a PROVAZ. Só
            coletamos esses dados depois que você aceita. Veja nossa{" "}
            <Link to="/privacidade" className="underline text-foreground">
              Política de Privacidade
            </Link>
            .
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={() => setCookieConsent("rejected")}>
            Rejeitar
          </Button>
          <Button
            size="sm"
            onClick={() => setCookieConsent("accepted")}
            className="bg-gradient-cta"
          >
            Aceitar
          </Button>
        </div>
      </div>
    </div>
  );
}
