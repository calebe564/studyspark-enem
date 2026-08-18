import { createFileRoute, Link } from "@tanstack/react-router";
import { Navbar } from "@/components/Navbar";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Award } from "lucide-react";

export const Route = createFileRoute("/certificados")({
  head: () => ({
    meta: [
      { title: "Certificados & Reconhecimento | PROVAZ" },
      { name: "description", content: "Conquiste certificados por metas e simulados no PROVAZ." },
    ],
  }),
  component: CertificadosPage,
});

function CertificadosPage() {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-16">
        <Card className="p-10 text-center">
          <div className="w-16 h-16 rounded-2xl bg-gradient-cta mx-auto flex items-center justify-center shadow-glow">
            <Award className="w-8 h-8 text-white" />
          </div>
          <h1 className="font-display text-2xl font-bold mt-5">Certificados chegando em breve</h1>
          <p className="text-sm text-muted-foreground mt-2 max-w-md mx-auto">
            Estamos finalizando o sistema de certificados por metas, simulados e redações. Assim que
            estiver pronto, suas conquistas reais vão aparecer aqui automaticamente.
          </p>
          <Button asChild className="mt-6 bg-gradient-cta">
            <Link to="/dashboard">Voltar ao dashboard</Link>
          </Button>
        </Card>
      </main>
    </div>
  );
}
