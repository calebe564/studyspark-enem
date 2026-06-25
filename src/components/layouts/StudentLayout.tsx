import type { ReactNode } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

/**
 * StudentLayout — shell EXCLUSIVO da área do aluno.
 *
 * Regra de separação:
 * - Usa Navbar + Footer públicos (tema claro, foco em aprendizado).
 * - NÃO compartilha sidebar/topbar com AdminLayout nem TeacherLayout.
 * Qualquer mudança feita aqui afeta SOMENTE alunos.
 */
export function StudentLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
