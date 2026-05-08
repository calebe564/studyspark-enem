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
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="rounded-2xl bg-gradient-to-b from-white/[0.04] to-white/[0.01] border border-white/10 p-5 h-32 relative overflow-hidden">
            <div className="absolute -top-10 -right-10 w-28 h-28 rounded-full bg-gradient-to-br from-fuchsia-500/30 to-cyan-400/20 blur-2xl" />
            <div className="h-3 w-16 bg-white/10 rounded mb-3" />
            <div className="h-6 w-24 bg-white/15 rounded mb-2" />
            <div className="h-2 w-32 bg-white/5 rounded" />
          </div>
        ))}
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
