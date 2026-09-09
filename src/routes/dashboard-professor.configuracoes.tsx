import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery, useMutation, queryOptions } from "@tanstack/react-query";
import { useState, Suspense, useEffect } from "react";
import { toast } from "sonner";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import {
  getMyTeacherSettings,
  updateMyTeacherSettings,
  type TeacherSettings,
} from "@/lib/teacher-settings.functions";
import {
  User, Bell, Wallet, Globe, Loader2, Save, Instagram, Youtube, Linkedin, Plus, X, ShieldAlert,
} from "lucide-react";
import { AccountDangerZone } from "@/components/AccountDangerZone";

const settingsQuery = () =>
  queryOptions({
    queryKey: ["teacher-settings"],
    queryFn: async () => await getMyTeacherSettings(),
  });

export const Route = createFileRoute("/dashboard-professor/configuracoes")({
  head: () => ({
    meta: [
      { title: "Configurações - PROVAZ Professor" },
      { name: "description", content: "Gerencie perfil, notificações e dados de repasse." },
    ],
  }),
  component: () => (
    <ProtectedRoute allow={["teacher", "admin", "super_admin"]}>
      <TeacherLayout>
        <Suspense fallback={<LoadingState />}>
          <SettingsContent />
        </Suspense>
      </TeacherLayout>
    </ProtectedRoute>
  ),
  errorComponent: ({ error, reset }) => {
    const router = useRouter();
    return (
      <TeacherLayout>
        <div className="p-8 text-center text-white/70">
          <p className="mb-4">
            Erro ao carregar configurações: {error instanceof Error ? error.message : String(error)}
          </p>
          <button
            onClick={() => { reset(); router.invalidate(); }}
            className="px-4 py-2 rounded-lg bg-emerald-500/20 border border-emerald-400/30 text-emerald-300"
          >
            Tentar novamente
          </button>
        </div>
      </TeacherLayout>
    );
  },
  notFoundComponent: () => <div>Página não encontrada</div>,
});

function LoadingState() {
  return (
    <div className="p-12 flex items-center justify-center text-white/50">
      <Loader2 className="w-6 h-6 animate-spin mr-2" />
      Carregando configurações…
    </div>
  );
}

type TabKey = "perfil" | "notificacoes" | "repasse" | "preferencias" | "conta";

const TABS: { key: TabKey; label: string; icon: typeof User }[] = [
  { key: "perfil", label: "Perfil público", icon: User },
  { key: "notificacoes", label: "Notificações", icon: Bell },
  { key: "repasse", label: "Dados de repasse", icon: Wallet },
  { key: "preferencias", label: "Preferências", icon: Globe },
  { key: "conta", label: "Conta", icon: ShieldAlert },
];

function SettingsContent() {
  const { data, refetch } = useSuspenseQuery(settingsQuery());
  const [tab, setTab] = useState<TabKey>("perfil");
  const [form, setForm] = useState<TeacherSettings>(data);
  const [specialtyInput, setSpecialtyInput] = useState("");

  useEffect(() => setForm(data), [data]);

  const save = useServerFn(updateMyTeacherSettings);
  const mut = useMutation({
    mutationFn: () => save({
      data: {
        display_name: form.display_name,
        headline: form.headline,
        bio: form.bio,
        avatar_url: form.avatar_url,
        cover_url: form.cover_url,
        specialties: form.specialties,
        social_instagram: form.social_instagram,
        social_youtube: form.social_youtube,
        social_linkedin: form.social_linkedin,
        preferences: form.preferences,
        payout: form.payout,
      },
    }),
    onSuccess: () => {
      toast.success("Configurações salvas");
      refetch();
    },
    onError: (err: Error) => toast.error(err.message ?? "Falha ao salvar"),
  });

  const update = <K extends keyof TeacherSettings>(k: K, v: TeacherSettings[K]) =>
    setForm((f) => ({ ...f, [k]: v }));
  const updatePref = <K extends keyof TeacherSettings["preferences"]>(k: K, v: TeacherSettings["preferences"][K]) =>
    setForm((f) => ({ ...f, preferences: { ...f.preferences, [k]: v } }));
  const updatePayout = <K extends keyof TeacherSettings["payout"]>(k: K, v: TeacherSettings["payout"][K]) =>
    setForm((f) => ({ ...f, payout: { ...f.payout, [k]: v } }));

  const addSpecialty = () => {
    const t = specialtyInput.trim();
    if (!t || form.specialties.includes(t) || form.specialties.length >= 12) return;
    update("specialties", [...form.specialties, t]);
    setSpecialtyInput("");
  };

  return (
    <div className="p-6 md:p-10 max-w-5xl mx-auto">
      <header className="mb-8">
        <div className="text-[10px] tracking-[0.25em] text-emerald-400/70 font-bold mb-1">ETAPA 14</div>
        <h1 className="text-3xl font-display font-bold">Configurações</h1>
        <p className="text-white/50 text-sm mt-1">
          Personalize seu perfil público, avisos e dados de recebimento.
        </p>
      </header>

      <div className="flex flex-wrap gap-2 mb-8 border-b border-white/5 pb-2">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm transition ${
                active
                  ? "bg-emerald-500/15 text-emerald-300 border border-emerald-400/30"
                  : "text-white/60 hover:text-white hover:bg-white/5 border border-transparent"
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="space-y-6">
        {tab === "perfil" && (
          <Card title="Perfil público">
            <Grid>
              <Field label="Nome de exibição">
                <Input value={form.display_name} onChange={(v) => update("display_name", v)} />
              </Field>
              <Field label="Slug">
                <Input value={form.slug} disabled />
              </Field>
              <Field label="Headline" span={2}>
                <Input
                  value={form.headline ?? ""}
                  onChange={(v) => update("headline", v || null)}
                  placeholder="Ex: Professor de Matemática - foco em ENEM"
                />
              </Field>
              <Field label="Bio" span={2}>
                <Textarea
                  rows={5}
                  value={form.bio ?? ""}
                  onChange={(v) => update("bio", v || null)}
                  placeholder="Conte sua trajetória, formação e diferenciais."
                />
              </Field>
              <Field label="URL do avatar">
                <Input value={form.avatar_url ?? ""} onChange={(v) => update("avatar_url", v || null)} placeholder="https://..." />
              </Field>
              <Field label="URL da capa">
                <Input value={form.cover_url ?? ""} onChange={(v) => update("cover_url", v || null)} placeholder="https://..." />
              </Field>
            </Grid>

            <div className="mt-6">
              <div className="text-xs text-white/50 mb-2">Especialidades ({form.specialties.length}/12)</div>
              <div className="flex flex-wrap gap-2 mb-2">
                {form.specialties.map((s) => (
                  <span key={s} className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-500/10 border border-emerald-400/20 text-emerald-200 text-xs">
                    {s}
                    <button onClick={() => update("specialties", form.specialties.filter((x) => x !== s))}>
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={specialtyInput}
                  onChange={(e) => setSpecialtyInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSpecialty(); } }}
                  className="flex-1 h-9 px-3 rounded-lg bg-white/5 border border-white/10 text-sm focus:border-emerald-400/50 outline-none"
                  placeholder="Ex: Matemática, ENEM, Estatística"
                />
                <button
                  onClick={addSpecialty}
                  className="px-3 h-9 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-sm flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" /> Adicionar
                </button>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
              <SocialField icon={Instagram} label="Instagram" value={form.social_instagram} onChange={(v) => update("social_instagram", v)} placeholder="@usuario" />
              <SocialField icon={Youtube} label="YouTube" value={form.social_youtube} onChange={(v) => update("social_youtube", v)} placeholder="URL do canal" />
              <SocialField icon={Linkedin} label="LinkedIn" value={form.social_linkedin} onChange={(v) => update("social_linkedin", v)} placeholder="URL do perfil" />
            </div>
          </Card>
        )}

        {tab === "notificacoes" && (
          <Card title="Notificações">
            <div className="space-y-3">
              <Toggle label="Receber avisos por e-mail" description="Novidades importantes da plataforma." checked={form.preferences.notify_email ?? true} onChange={(v) => updatePref("notify_email", v)} />
              <Toggle label="Notificações push" description="Alertas em tempo real no navegador." checked={form.preferences.notify_push ?? true} onChange={(v) => updatePref("notify_push", v)} />
              <Toggle label="Novo aluno matriculado" description="Quando alguém entrar em um dos seus cursos." checked={form.preferences.notify_new_student ?? true} onChange={(v) => updatePref("notify_new_student", v)} />
              <Toggle label="Nova redação enviada" description="Quando um aluno enviar uma redação para correção." checked={form.preferences.notify_new_essay ?? true} onChange={(v) => updatePref("notify_new_essay", v)} />
              <Toggle label="Repasse financeiro" description="Confirmação de pagamentos e saques." checked={form.preferences.notify_payout ?? true} onChange={(v) => updatePref("notify_payout", v)} />
            </div>
          </Card>
        )}

        {tab === "repasse" && (
          <Card title="Dados de repasse">
            <p className="text-xs text-white/50 mb-4">Estes dados são criptografados e usados exclusivamente para o pagamento dos seus ganhos.</p>
            <Grid>
              <Field label="Método">
                <select
                  className="w-full h-10 px-3 rounded-lg bg-white/5 border border-white/10 text-sm outline-none"
                  value={form.payout.method ?? "pix"}
                  onChange={(e) => updatePayout("method", e.target.value as "pix" | "bank")}
                >
                  <option value="pix">PIX</option>
                  <option value="bank">Conta bancária</option>
                </select>
              </Field>
              <Field label="Nome do titular">
                <Input value={form.payout.holder_name ?? ""} onChange={(v) => updatePayout("holder_name", v)} />
              </Field>
              <Field label="CPF/CNPJ do titular">
                <Input value={form.payout.holder_document ?? ""} onChange={(v) => updatePayout("holder_document", v)} placeholder="000.000.000-00" />
              </Field>
              {(form.payout.method ?? "pix") === "pix" ? (
                <Field label="Chave PIX" span={2}>
                  <Input value={form.payout.pix_key ?? ""} onChange={(v) => updatePayout("pix_key", v)} placeholder="e-mail, CPF, telefone ou chave aleatória" />
                </Field>
              ) : (
                <>
                  <Field label="Banco">
                    <Input value={form.payout.bank_name ?? ""} onChange={(v) => updatePayout("bank_name", v)} />
                  </Field>
                  <Field label="Agência">
                    <Input value={form.payout.agency ?? ""} onChange={(v) => updatePayout("agency", v)} />
                  </Field>
                  <Field label="Conta">
                    <Input value={form.payout.account ?? ""} onChange={(v) => updatePayout("account", v)} />
                  </Field>
                </>
              )}
            </Grid>
          </Card>
        )}

        {tab === "preferencias" && (
          <Card title="Preferências">
            <Grid>
              <Field label="Idioma">
                <select
                  className="w-full h-10 px-3 rounded-lg bg-white/5 border border-white/10 text-sm outline-none"
                  value={form.preferences.language ?? "pt-BR"}
                  onChange={(e) => updatePref("language", e.target.value as "pt-BR" | "en-US" | "es-ES")}
                >
                  <option value="pt-BR">Português (Brasil)</option>
                  <option value="en-US">English (US)</option>
                  <option value="es-ES">Español</option>
                </select>
              </Field>
              <Field label="Tema preferido">
                <select
                  className="w-full h-10 px-3 rounded-lg bg-white/5 border border-white/10 text-sm outline-none"
                  value={form.preferences.theme ?? "system"}
                  onChange={(e) => updatePref("theme", e.target.value as "light" | "dark" | "system")}
                >
                  <option value="system">Automático</option>
                  <option value="light">Claro</option>
                  <option value="dark">Escuro</option>
                </select>
              </Field>
            </Grid>
          </Card>
        )}

        {tab === "conta" && <AccountDangerZone />}

        {tab !== "conta" && (
        <div className="flex justify-end sticky bottom-4">
          <button
            onClick={() => mut.mutate()}
            disabled={mut.isPending}
            className="flex items-center gap-2 px-5 h-11 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-black font-bold text-sm shadow-lg shadow-emerald-500/20 disabled:opacity-60"
          >
            {mut.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Salvar alterações
          </button>
        </div>
        )}
      </div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-white/5 bg-white/[0.02] p-6">
      <h2 className="text-lg font-display font-bold mb-5">{title}</h2>
      {children}
    </section>
  );
}
function Grid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{children}</div>;
}
function Field({ label, span, children }: { label: string; span?: number; children: React.ReactNode }) {
  return (
    <label className={`block ${span === 2 ? "md:col-span-2" : ""}`}>
      <span className="block text-xs text-white/50 mb-1.5">{label}</span>
      {children}
    </label>
  );
}
function Input({ value, onChange, placeholder, disabled }: { value: string; onChange?: (v: string) => void; placeholder?: string; disabled?: boolean }) {
  return (
    <input
      value={value}
      disabled={disabled}
      onChange={(e) => onChange?.(e.target.value)}
      placeholder={placeholder}
      className="w-full h-10 px-3 rounded-lg bg-white/5 border border-white/10 text-sm outline-none focus:border-emerald-400/50 disabled:opacity-60"
    />
  );
}
function Textarea({ value, onChange, placeholder, rows }: { value: string; onChange: (v: string) => void; placeholder?: string; rows?: number }) {
  return (
    <textarea
      value={value}
      rows={rows}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm outline-none focus:border-emerald-400/50 resize-y"
    />
  );
}
function SocialField({ icon: Icon, label, value, onChange, placeholder }: { icon: typeof Instagram; label: string; value: string | null; onChange: (v: string | null) => void; placeholder?: string }) {
  return (
    <label className="block">
      <span className="flex items-center gap-1.5 text-xs text-white/50 mb-1.5"><Icon className="w-3.5 h-3.5" />{label}</span>
      <input
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
        placeholder={placeholder}
        className="w-full h-10 px-3 rounded-lg bg-white/5 border border-white/10 text-sm outline-none focus:border-emerald-400/50"
      />
    </label>
  );
}
function Toggle({ label, description, checked, onChange }: { label: string; description?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-start justify-between gap-4 p-4 rounded-lg border border-white/5 bg-white/[0.02] cursor-pointer">
      <div>
        <div className="text-sm font-medium">{label}</div>
        {description && <div className="text-xs text-white/50 mt-0.5">{description}</div>}
      </div>
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={`relative w-11 h-6 rounded-full transition ${checked ? "bg-emerald-500" : "bg-white/10"}`}
        aria-pressed={checked}
      >
        <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition ${checked ? "translate-x-5" : ""}`} />
      </button>
    </label>
  );
}
