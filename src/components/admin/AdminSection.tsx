import { Construction } from "lucide-react";

export function AdminSection({ title, eyebrow, description, accent = "fuchsia" }: {
  title: string; eyebrow: string; description: string; accent?: string;
}) {
  return (
    <div className="p-8 space-y-6">
      <div>
        <div className={`text-[10px] tracking-[0.3em] text-${accent}-400 font-bold mb-2`}>{eyebrow.toUpperCase()}</div>
        <h1 className="font-display text-3xl font-black">{title}</h1>
        <p className="text-white/40 text-sm mt-1 max-w-2xl">{description}</p>
      </div>


      <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-12 text-center">
        <div className="w-12 h-12 rounded-xl bg-fuchsia-500/15 border border-fuchsia-500/30 grid place-items-center mx-auto mb-4">
          <Construction className="w-5 h-5 text-fuchsia-400" />
        </div>
        <div className="font-display font-black text-lg">Módulo em construção</div>
        <p className="text-sm text-white/40 max-w-sm mx-auto mt-1.5">
          Esta seção está pronta para receber as integrações específicas do módulo. Toda a infraestrutura administrativa, autenticação e logs já estão ativos.
        </p>
      </div>
    </div>
  );
}
