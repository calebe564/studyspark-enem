import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Award, Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Navbar } from "@/components/Navbar";
import { RequireAuth } from "@/components/RequireAuth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { listMyCertificates, type MyCertificate } from "@/lib/course-progress.functions";
import { exportCertificatePdf } from "@/lib/certificate-pdf";

export const Route = createFileRoute("/certificados")({
  head: () => ({
    meta: [
      { title: "Certificados & Reconhecimento | PROVAZ" },
      { name: "description", content: "Seus certificados de cursos concluídos no PROVAZ." },
    ],
  }),
  component: () => (
    <RequireAuth>
      <CertificadosPage />
    </RequireAuth>
  ),
});

function CertificadosPage() {
  const fn = useServerFn(listMyCertificates);
  const q = useQuery({ queryKey: ["my-certificates"], queryFn: () => fn() });
  const [downloading, setDownloading] = useState<string | null>(null);
  const certs = q.data?.certificates ?? [];

  const download = async (cert: MyCertificate) => {
    setDownloading(cert.code);
    try {
      await exportCertificatePdf({
        id: cert.code,
        title: cert.courseTitle,
        subtitle: "Conclusão de curso",
        studentName: cert.studentName,
        date: new Date(cert.issuedAt).toLocaleDateString("pt-BR"),
        tier: "ouro",
        typeLabel: "Curso",
        verifyUrl: `https://studyspark-enem.lovable.app/certificados/verificar?codigo=${encodeURIComponent(cert.code)}`,
      });
    } catch {
      toast.error("Não foi possível gerar o certificado em PDF.");
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-16">
        <h1 className="font-display text-3xl font-bold">Meus certificados</h1>
        <p className="text-sm text-muted-foreground mt-2">
          Conclua 100% das aulas de um curso e seja aprovado na prova final para ganhar o
          certificado digital.
        </p>

        {q.isLoading ? (
          <div className="mt-10 flex justify-center">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : certs.length === 0 ? (
          <Card className="p-10 text-center mt-8">
            <div className="w-16 h-16 rounded-2xl bg-gradient-cta mx-auto flex items-center justify-center shadow-glow">
              <Award className="w-8 h-8 text-white" />
            </div>
            <h2 className="font-display text-2xl font-bold mt-5">Nenhum certificado ainda</h2>
            <p className="text-sm text-muted-foreground mt-2 max-w-md mx-auto">
              Assim que você concluir todas as aulas de um curso, o certificado aparece aqui
              automaticamente — e você pode baixar o PDF.
            </p>
            <Button asChild className="mt-6 bg-gradient-cta">
              <Link to="/meus-cursos">Ver meus cursos</Link>
            </Button>
          </Card>
        ) : (
          <div className="mt-8 space-y-3">
            {certs.map((c) => (
              <Card key={c.code} className="p-5 flex flex-wrap items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-gradient-cta flex items-center justify-center shrink-0">
                  <Award className="w-6 h-6 text-white" />
                </div>
                <div className="flex-1 min-w-40">
                  <p className="font-semibold">{c.courseTitle}</p>
                  <p className="text-xs text-muted-foreground">
                    Emitido em {new Date(c.issuedAt).toLocaleDateString("pt-BR")} · Código {c.code}
                  </p>
                </div>
                <Button
                  onClick={() => void download(c)}
                  disabled={downloading === c.code}
                  className="gap-2"
                >
                  {downloading === c.code ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  Baixar PDF
                </Button>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
