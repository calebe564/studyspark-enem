import { useEffect, useState } from "react";
import { ProvazIcon } from "./Logo";

/**
 * Splash Screen - experiência de abertura mobile-first.
 *
 * Mostra a logo redonda com animação gamificada enquanto o app
 * inicializa. Sai com fade + scale suave para não quebrar o fluxo.
 */

export function SplashScreen() {
  const [phase, setPhase] = useState<"enter" | "settle" | "exit">("enter");

  useEffect(() => {
    // Após montagem, entra na fase "settle" para garantir que a
    // animação de entrada comece do estado correto.
    const settleTimer = setTimeout(() => setPhase("settle"), 50);

    // Sai automaticamente após ~2.2s - suficiente para dar impacto
    // visual sem tornar a experiência lenta.
    const exitTimer = setTimeout(() => setPhase("exit"), 2200);

    return () => {
      clearTimeout(settleTimer);
      clearTimeout(exitTimer);
    };
  }, []);

  const isExiting = phase === "exit";

  return (
    <div
      aria-hidden={isExiting}
      className={`
        fixed inset-0 z-[9999]
        flex flex-col items-center justify-center
        bg-[#F7F8FC]
        transition-opacity duration-700 ease-[cubic-bezier(0.4,0,0.2,1)]
        ${isExiting ? "pointer-events-none opacity-0" : "opacity-100"}
      `}
    >
      {/* Glow ambiente sutil */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(circle at 50% 45%, rgba(91,42,232,0.12) 0%, transparent 60%)",
        }}
      />

      {/* Logo com animação escalonada */}
      <div
        className={`
          relative flex flex-col items-center gap-5
          transition-transform duration-700 ease-[cubic-bezier(0.4,0,0.2,1)]
          ${isExiting ? "scale-90" : "scale-100"}
        `}
      >
        <div
          className={`
            transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)]
            ${phase === "enter" ? "opacity-0 scale-75" : "opacity-100 scale-100"}
          `}
        >
          <ProvazIcon
            size={128}
            className="shadow-glow rounded-full"
            imgClassName="!w-32 !h-32"
          />
        </div>

        {/* Wordmark */}
        <div
          className={`
            flex flex-col items-center gap-1
            transition-all duration-500 delay-150
            ${phase === "enter" ? "opacity-0 translate-y-3" : "opacity-100 translate-y-0"}
          `}
        >
          <span className="text-2xl font-bold tracking-tight text-[#0F1B3D]">
            PROVAZ
          </span>
          <span className="text-sm font-medium text-[#4B5675]">
            Estude com estratégia. Evolua. Passe.
          </span>
        </div>

        {/* Indicador de progresso estilo gamificado */}
        <div
          className={`
            mt-2 flex items-center gap-1.5
            transition-all duration-500 delay-300
            ${phase === "enter" ? "opacity-0" : "opacity-100"}
            ${isExiting ? "opacity-0" : ""}
          `}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#2E3EE8] animate-[bounce-soft_1.2s_ease-in-out_infinite]" />
          <span className="h-1.5 w-1.5 rounded-full bg-[#5B2AE8] animate-[bounce-soft_1.2s_ease-in-out_infinite_150ms]" />
          <span className="h-1.5 w-1.5 rounded-full bg-[#F26B2A] animate-[bounce-soft_1.2s_ease-in-out_infinite_300ms]" />
        </div>
      </div>
    </div>
  );
}
