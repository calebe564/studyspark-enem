import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Plus, Pencil, Trash2, Save, X, Eye, EyeOff, GripVertical,
  Sparkles, Loader2, AlertCircle,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useAdmin } from "@/hooks/useAdmin";

export const Route = createFileRoute("/admin/planos")({
  component: AdminPlanos,
  head: () => ({
    meta: [{ title: "Planos · Admin · PROVAZ" }, { name: "robots", content: "noindex,nofollow" }],
  }),
});

type Plan = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  badge: string | null;
  monthly_price: number;
  annual_price: number;
  annual_from_price: number | null;
  benefits: string[];
  display_order: number;
  highlight_color: string;
  is_active: boolean;
  is_highlighted: boolean;
  stripe_monthly_price_id: string | null;
  stripe_annual_price_id: string | null;
  cta_label: string | null;
};

type PlanDraft = Omit<Plan, "id"> & { id?: string };

const EMPTY_DRAFT: PlanDraft = {
  slug: "",
  name: "",
  tagline: "",
  badge: "",
  monthly_price: 0,
  annual_price: 0,
  annual_from_price: null,
  benefits: [],
  display_order: 99,
  highlight_color: "#7c3aed",
  is_active: true,
  is_highlighted: false,
  stripe_monthly_price_id: "",
  stripe_annual_price_id: "",
  cta_label: "",
};

function AdminPlanos() {
  const { isAdmin, loading: loadingAdmin } = useAdmin();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<PlanDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase
      .from("pricing_plans")
      .select("*")
      .order("display_order", { ascending: true });
    if (error) {
      setError(error.message);
    } else {
      setPlans(
        (data ?? []).map((row) => ({
          ...row,
          benefits: Array.isArray(row.benefits) ? (row.benefits as string[]) : [],
        })) as Plan[],
      );
      setError(null);
    }
    setLoading(false);
  }

  useEffect(() => {
    if (!loadingAdmin && isAdmin) load();
  }, [loadingAdmin, isAdmin]);

  async function toggleActive(p: Plan) {
    setSavingId(p.id);
    const { error } = await supabase
      .from("pricing_plans")
      .update({ is_active: !p.is_active })
      .eq("id", p.id);
    setSavingId(null);
    if (error) {
      setError(error.message);
    } else {
      setPlans((prev) => prev.map((x) => (x.id === p.id ? { ...x, is_active: !p.is_active } : x)));
    }
  }

  async function remove(p: Plan) {
    if (!confirm(`Excluir o plano "${p.name}"? Esta ação não pode ser desfeita.`)) return;
    setSavingId(p.id);
    const { error } = await supabase.from("pricing_plans").delete().eq("id", p.id);
    setSavingId(null);
    if (error) {
      setError(error.message);
    } else {
      setPlans((prev) => prev.filter((x) => x.id !== p.id));
    }
  }

  async function save(draft: PlanDraft) {
    setError(null);
    const payload = {
      slug: draft.slug.trim(),
      name: draft.name.trim(),
      tagline: draft.tagline?.trim() || null,
      badge: draft.badge?.trim() || null,
      monthly_price: Number(draft.monthly_price) || 0,
      annual_price: Number(draft.annual_price) || 0,
      annual_from_price: draft.annual_from_price ? Number(draft.annual_from_price) : null,
      benefits: draft.benefits.filter((b) => b.trim().length > 0),
      display_order: Number(draft.display_order) || 0,
      highlight_color: draft.highlight_color || "#7c3aed",
      is_active: draft.is_active,
      is_highlighted: draft.is_highlighted,
      stripe_monthly_price_id: draft.stripe_monthly_price_id?.trim() || null,
      stripe_annual_price_id: draft.stripe_annual_price_id?.trim() || null,
      cta_label: draft.cta_label?.trim() || null,
    };

    if (!payload.slug || !payload.name) {
      setError("Slug e nome são obrigatórios.");
      return;
    }

    if (draft.id) {
      const { error } = await supabase.from("pricing_plans").update(payload).eq("id", draft.id);
      if (error) return setError(error.message);
    } else {
      const { error } = await supabase.from("pricing_plans").insert(payload);
      if (error) return setError(error.message);
    }
    setEditing(null);
    await load();
  }

  if (loadingAdmin) {
    return (
      <div className="p-8 text-white/60 flex items-center gap-3">
        <Loader2 className="w-4 h-4 animate-spin" /> Carregando…
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 max-w-6xl mx-auto">
      <header className="flex items-center justify-between mb-6">
        <div>
          <div className="text-xs text-white/40 uppercase tracking-wider font-bold">Monetização</div>
          <h1 className="font-display font-bold text-2xl flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-fuchsia-400" /> Planos de assinatura
          </h1>
          <p className="text-sm text-white/50 mt-1">
            Gerencie os planos exibidos na página /pricing. Alterações são aplicadas imediatamente.
          </p>
        </div>
        <Button
          onClick={() => setEditing({ ...EMPTY_DRAFT })}
          className="bg-gradient-to-r from-fuchsia-500 to-violet-500 hover:opacity-90"
        >
          <Plus className="w-4 h-4 mr-2" /> Novo plano
        </Button>
      </header>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-300 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="text-white/50 flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Carregando planos…</div>
      ) : (
        <div className="space-y-3">
          {plans.length === 0 && (
            <div className="text-center py-12 text-white/40 border border-white/5 rounded-xl">
              Nenhum plano cadastrado.
            </div>
          )}
          {plans.map((p) => (
            <div
              key={p.id}
              className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden"
            >
              <div className="flex items-center gap-4 p-4">
                <div
                  className="w-1 h-12 rounded-full"
                  style={{ background: p.highlight_color }}
                />
                <GripVertical className="w-4 h-4 text-white/20" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="font-display font-bold">{p.name}</div>
                    <span className="text-xs text-white/40">/{p.slug}</span>
                    {p.is_highlighted && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-fuchsia-500/15 text-fuchsia-300 border border-fuchsia-500/30">
                        Destaque
                      </span>
                    )}
                    {p.badge && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                        {p.badge}
                      </span>
                    )}
                    {!p.is_active && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-white/60">
                        Inativo
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-white/50 mt-1">
                    R$ {p.monthly_price.toFixed(2)}/mês · R$ {p.annual_price.toFixed(2)}/ano ·
                    Ordem {p.display_order} · {p.benefits.length} benefícios
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => toggleActive(p)}
                    disabled={savingId === p.id}
                    title={p.is_active ? "Desativar" : "Ativar"}
                    className="p-2 rounded-md text-white/60 hover:text-white hover:bg-white/5"
                  >
                    {p.is_active ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                  <button
                    onClick={() => setEditing({ ...p, benefits: [...p.benefits] })}
                    className="p-2 rounded-md text-white/60 hover:text-white hover:bg-white/5"
                    title="Editar"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => remove(p)}
                    disabled={savingId === p.id}
                    className="p-2 rounded-md text-red-400/70 hover:text-red-300 hover:bg-red-500/10"
                    title="Excluir"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <PlanEditor
          draft={editing}
          onCancel={() => setEditing(null)}
          onSave={save}
        />
      )}
    </div>
  );
}

function PlanEditor({
  draft: initial,
  onCancel,
  onSave,
}: {
  draft: PlanDraft;
  onCancel: () => void;
  onSave: (d: PlanDraft) => Promise<void>;
}) {
  const [draft, setDraft] = useState<PlanDraft>(initial);
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof PlanDraft>(k: K, v: PlanDraft[K]) =>
    setDraft((d) => ({ ...d, [k]: v }));

  function updateBenefit(idx: number, value: string) {
    setDraft((d) => {
      const next = [...d.benefits];
      next[idx] = value;
      return { ...d, benefits: next };
    });
  }
  function addBenefit() {
    setDraft((d) => ({ ...d, benefits: [...d.benefits, ""] }));
  }
  function removeBenefit(idx: number) {
    setDraft((d) => ({ ...d, benefits: d.benefits.filter((_, i) => i !== idx) }));
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#0B0F1E] border border-white/10 rounded-2xl max-w-2xl w-full my-8 max-h-[calc(100vh-4rem)] overflow-y-auto">
        <header className="flex items-center justify-between p-5 border-b border-white/10 sticky top-0 bg-[#0B0F1E] z-10">
          <h2 className="font-display font-bold text-lg">
            {draft.id ? "Editar plano" : "Novo plano"}
          </h2>
          <button onClick={onCancel} className="p-1.5 rounded-md hover:bg-white/5 text-white/60">
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="p-5 space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Slug (identificador único)" required>
              <input
                value={draft.slug}
                onChange={(e) => set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ""))}
                placeholder="premium"
                className="input"
              />
            </Field>
            <Field label="Nome" required>
              <input value={draft.name} onChange={(e) => set("name", e.target.value)} placeholder="PROVAZ Premium" className="input" />
            </Field>
          </div>

          <Field label="Subtítulo / tagline">
            <input value={draft.tagline ?? ""} onChange={(e) => set("tagline", e.target.value)} placeholder="O plano mais escolhido..." className="input" />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Selo (badge)">
              <input value={draft.badge ?? ""} onChange={(e) => set("badge", e.target.value)} placeholder="⭐ MAIS POPULAR" className="input" />
            </Field>
            <Field label="Texto do botão (CTA)">
              <input value={draft.cta_label ?? ""} onChange={(e) => set("cta_label", e.target.value)} placeholder="Assinar Premium" className="input" />
            </Field>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Field label="Preço mensal (R$)">
              <input type="number" step="0.01" value={draft.monthly_price} onChange={(e) => set("monthly_price", Number(e.target.value))} className="input" />
            </Field>
            <Field label="Preço anual (R$)">
              <input type="number" step="0.01" value={draft.annual_price} onChange={(e) => set("annual_price", Number(e.target.value))} className="input" />
            </Field>
            <Field label="Preço 'de' anual (R$)">
              <input
                type="number" step="0.01"
                value={draft.annual_from_price ?? ""}
                onChange={(e) => set("annual_from_price", e.target.value ? Number(e.target.value) : null)}
                placeholder="478.80"
                className="input"
              />
            </Field>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Field label="Ordem de exibição">
              <input type="number" value={draft.display_order} onChange={(e) => set("display_order", Number(e.target.value))} className="input" />
            </Field>
            <Field label="Cor de destaque">
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={draft.highlight_color}
                  onChange={(e) => set("highlight_color", e.target.value)}
                  className="w-10 h-10 rounded-md bg-transparent border border-white/10 cursor-pointer"
                />
                <input
                  value={draft.highlight_color}
                  onChange={(e) => set("highlight_color", e.target.value)}
                  className="input flex-1"
                />
              </div>
            </Field>
            <Field label="Visibilidade">
              <div className="flex flex-col gap-2 pt-2">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={draft.is_active} onChange={(e) => set("is_active", e.target.checked)} />
                  Plano ativo
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={draft.is_highlighted} onChange={(e) => set("is_highlighted", e.target.checked)} />
                  Destacar visualmente
                </label>
              </div>
            </Field>
          </div>

          <Field label="Benefícios">
            <div className="space-y-2">
              {draft.benefits.map((b, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input value={b} onChange={(e) => updateBenefit(i, e.target.value)} className="input flex-1" placeholder={`Benefício ${i + 1}`} />
                  <button onClick={() => removeBenefit(i)} className="p-2 text-red-400/70 hover:text-red-300 hover:bg-red-500/10 rounded-md">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={addBenefit}
                className="text-sm text-fuchsia-300 hover:text-fuchsia-200 flex items-center gap-1.5 mt-1"
              >
                <Plus className="w-4 h-4" /> Adicionar benefício
              </button>
            </div>
          </Field>

          <details className="border border-white/10 rounded-lg">
            <summary className="cursor-pointer p-3 text-sm text-white/70 hover:text-white">
              IDs de preço do Stripe (opcional)
            </summary>
            <div className="grid grid-cols-2 gap-3 p-3 pt-0">
              <Field label="Stripe price ID mensal">
                <input value={draft.stripe_monthly_price_id ?? ""} onChange={(e) => set("stripe_monthly_price_id", e.target.value)} placeholder="premium_monthly" className="input" />
              </Field>
              <Field label="Stripe price ID anual">
                <input value={draft.stripe_annual_price_id ?? ""} onChange={(e) => set("stripe_annual_price_id", e.target.value)} placeholder="premium_annual" className="input" />
              </Field>
            </div>
          </details>
        </div>

        <footer className="flex items-center justify-end gap-2 p-5 border-t border-white/10 sticky bottom-0 bg-[#0B0F1E]">
          <Button variant="ghost" onClick={onCancel}>Cancelar</Button>
          <Button
            disabled={saving}
            onClick={async () => { setSaving(true); await onSave(draft); setSaving(false); }}
            className="bg-gradient-to-r from-emerald-500 to-teal-500"
          >
            {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
            Salvar plano
          </Button>
        </footer>
      </div>

      <style>{`
        .input {
          width: 100%;
          background: rgba(255,255,255,0.04);
          border: 1px solid rgba(255,255,255,0.08);
          border-radius: 8px;
          padding: 8px 12px;
          font-size: 14px;
          color: white;
          outline: none;
          transition: border-color 120ms;
        }
        .input:focus { border-color: rgba(217,70,239,0.5); background: rgba(255,255,255,0.06); }
        .input::placeholder { color: rgba(255,255,255,0.3); }
      `}</style>
    </div>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-white/60 mb-1.5 block">
        {label} {required && <span className="text-fuchsia-400">*</span>}
      </span>
      {children}
    </label>
  );
}
