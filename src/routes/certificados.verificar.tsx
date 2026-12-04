// Verificação pública de certificado (link impresso no PDF do certificado).
// Página aberta, sem login: quem recebe o PDF confere o código aqui.
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Award, BadgeCheck, Loader2, Search, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { verifyCertificate, type CertificateVerification } from "@/lib/certificate-verify.functions";

export const Route = createFileRoute("/certificados/verificar")({
  validateSearch: (search: Record<string, unknown>): { codigo?: string } => ({
    codigo: typeof search.codigo === "string" ? search.codigo.slice(0, 20) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Verificar certificado · PROVAZ" },
      { name: "description", content: "Confira a autenticidade de um certificado de curso do PROVAZ pelo código." },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: VerifyCertificatePage,
});

function VerifyCertificatePage() {
  const { codigo } = Route.useSearch();
  const verifyFn = useServerFn(verifyCertificate);
  const [code, setCode] = useState(codigo ?? "");
  const [result, setResult] = useState<CertificateVerification | null>(null);
  const [checking, setChecking] = useState(false);

  const check = async (value: string) => {
    const v = value.trim().toUpperCase();
    if (!v) return;
    setChecking(true);
    try {
      const r = await verifyFn({ data: { code: v } });
      setResult(r);
    } catch {
      toast.error("Não foi possível verificar o código agora.");
    } finally {
      setChecking(false);
    }
  };

  // Chega com ?codigo=PRVZ-XXXXXXXX (link do PDF): verifica direto.
  useEffect(() => {
    if (codigo) void check(codigo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codigo]);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="max-w-xl mx-auto px-4 sm:px-6 py-16">
        <div className="text-center">
          <div className="w-16 h-16 rounded-2xl bg-gradient-cta mx-auto flex items-center justify-center shadow-glow">
            <Award className="w-8 h-8 text-white" />
          </div>
          <h1 className="font-display text-3xl font-bold mt-5">Verificar certificado</h1>
          <p className="text-sm text-muted-foreground mt-2">
            Digite o código impresso no certificado (ex.: PRVZ-1A2B3C4D) para conferir
            se ele foi emitido pelo PROVAZ.
          </p>
        </div>

        <form
          className="mt-8 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setResult(null);
            void check(code);
          }}
        >
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="PRVZ-XXXXXXXX"
            className="font-mono uppercase"
            maxLength={20}
            aria-label="Código do certificado"
          />
          <Button type="submit" disabled={checking || !code.trim()} className="gap-2 shrink-0">
            {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            Verificar
          </Button>
        </form>

        {result && (
          <Card className="p-6 mt-6 text-center">
            {result.valid ? (
              <>
                <BadgeCheck className="w-12 h-12 text-emerald-500 mx-auto" />
                <h2 className="font-display text-xl font-bold mt-3">Certificado válido</h2>
                <p className="text-sm text-muted-foreground mt-2">
                  Emitido para <span className="font-semibold text-foreground">{result.studentName}</span> pela
                  conclusão do curso <span className="font-semibold text-foreground">{result.courseTitle}</span>.
                </p>
                <p className="text-xs text-muted-foreground mt-3">
                  Emitido em {new Date(result.issuedAt).toLocaleDateString("pt-BR")} · Código {result.code}
                </p>
              </>
            ) : (
              <>
                <XCircle className="w-12 h-12 text-destructive mx-auto" />
                <h2 className="font-display text-xl font-bold mt-3">Código não encontrado</h2>
                <p className="text-sm text-muted-foreground mt-2">
                  Nenhum certificado do PROVAZ com este código. Confira a digitação ou fale com o
                  suporte.
                </p>
              </>
            )}
          </Card>
        )}

        <p className="text-center text-xs text-muted-foreground mt-8">
          Já tem conta no PROVAZ?{" "}
          <Link to="/certificados" className="text-primary underline underline-offset-2">
            Ver meus certificados
          </Link>
        </p>
      </main>
    </div>
  );
}
