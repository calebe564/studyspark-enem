import { createFileRoute, Link } from "@tanstack/react-router";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PasskeysManager } from "@/components/PasskeysManager";
import { ChevronLeft } from "lucide-react";

export const Route = createFileRoute("/_authenticated/passkeys")({
  head: () => ({
    meta: [
      { title: "Passkeys — Login biométrico" },
      { name: "description", content: "Gerencie seus dispositivos de login biométrico (Face ID, impressão digital, Windows Hello)." },
    ],
  }),
  component: PasskeysPage,
});

function PasskeysPage() {
  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="max-w-2xl mx-auto px-4 py-8">
        <Link to="/perfil" className="inline-flex items-center text-sm text-muted-foreground hover:text-primary mb-4">
          <ChevronLeft className="w-4 h-4 mr-1" /> Voltar ao perfil
        </Link>
        <h1 className="text-2xl font-bold mb-1">Segurança e login</h1>
        <p className="text-sm text-muted-foreground mb-6">
          Configure passkeys para entrar com biometria — sem precisar digitar senha.
        </p>
        <PasskeysManager />
      </main>
      <Footer />
    </div>
  );
}
