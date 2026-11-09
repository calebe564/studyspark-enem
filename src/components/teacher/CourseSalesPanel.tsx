import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Clock, Loader2, Send, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { setMyCourseStatus, updateMyCourse } from "@/lib/teacher-courses.functions";

const FEE = 0.2;
const brl = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

interface Props {
  courseId: string;
  status: string;
  isFree: boolean;
  priceCents: number;
  originalPriceCents: number | null;
  reviewNotes: string | null;
}

/** Painel "Preço e venda": o professor define o valor e envia o curso para aprovação. */
export function CourseSalesPanel({ courseId, status, isFree, priceCents, originalPriceCents, reviewNotes }: Props) {
  const qc = useQueryClient();
  const update = useServerFn(updateMyCourse);
  const setStatus = useServerFn(setMyCourseStatus);
  const [free, setFree] = useState(isFree);
  const [price, setPrice] = useState(priceCents ? (priceCents / 100).toFixed(2).replace(".", ",") : "");
  const [original, setOriginal] = useState(originalPriceCents ? (originalPriceCents / 100).toFixed(2).replace(".", ",") : "");

  const toCents = (v: string) => Math.round(Number(v.replace(/\./g, "").replace(",", ".")) * 100) || 0;
  const cents = free ? 0 : toCents(price);
  const net = Math.round(cents * (1 - FEE));

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["my-course-tree", courseId] });
    qc.invalidateQueries({ queryKey: ["my-courses"] });
  };

  const save = useMutation({
    mutationFn: () => {
      if (!free && cents < 990) throw new Error("O preço mínimo é R$ 9,90.");
      const orig = toCents(original);
      return update({
        data: {
          id: courseId,
          is_free: free,
          price_cents: cents,
          original_price_cents: !free && orig > cents ? orig : null,
        },
      });
    },
    onSuccess: () => { toast.success("Preço salvo"); refresh(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const submit = useMutation({
    mutationFn: async () => {
      await save.mutateAsync();
      return setStatus({ data: { id: courseId, status: "pending_review" } });
    },
    onSuccess: () => { toast.success("Curso enviado para revisão da equipe"); refresh(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const canSubmit = status === "draft" || status === "rejected";

  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Wallet className="w-5 h-5 text-cyan-400" /> Preço e venda
        </h2>
        <label className="flex items-center gap-2 text-sm text-white/70">
          <Switch checked={free} onCheckedChange={setFree} /> Curso gratuito
        </label>
      </div>

      {status === "pending_review" && (
        <p className="flex items-center gap-2 text-sm rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-sky-200">
          <Clock className="w-4 h-4" /> Em revisão pela equipe. Você será avisado quando for aprovado.
        </p>
      )}
      {status === "rejected" && (
        <p className="flex items-start gap-2 text-sm rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-rose-200">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>Reprovado: {reviewNotes || "sem motivo informado"}. Ajuste e envie de novo.</span>
        </p>
      )}

      {!free && (
        <div className="grid sm:grid-cols-3 gap-3">
          <label className="space-y-1">
            <span className="text-xs text-white/50">Preço de venda (R$)</span>
            <Input inputMode="decimal" placeholder="97,00" value={price} onChange={(e) => setPrice(e.target.value)} />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-white/50">Preço "de" riscado (opcional)</span>
            <Input inputMode="decimal" placeholder="197,00" value={original} onChange={(e) => setOriginal(e.target.value)} />
          </label>
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2">
            <div className="text-xs text-emerald-200/70">Você recebe por venda</div>
            <div className="text-xl font-bold text-emerald-300 tabular-nums">{brl(net)}</div>
            <div className="text-[11px] text-white/40">Taxa da plataforma: 20%</div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => save.mutate()} disabled={save.isPending}>
          {save.isPending && <Loader2 className="w-4 h-4 animate-spin mr-2" />} Salvar preço
        </Button>
        {canSubmit && (
          <Button size="sm" className="gap-2" onClick={() => submit.mutate()} disabled={submit.isPending}>
            {submit.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Enviar para revisão
          </Button>
        )}
      </div>
    </section>
  );
}
