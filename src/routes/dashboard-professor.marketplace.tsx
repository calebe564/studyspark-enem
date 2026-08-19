import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
  BarChart, Bar,
} from "recharts";
import {
  DollarSign, TrendingUp, ShoppingCart, Ticket, Plus, Power, Trash2, Tag,
  Percent, Receipt,
} from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { TeacherCard } from "@/components/teacher/TeacherCard";
import { TeacherKpi } from "@/components/teacher/TeacherKpi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  listCoursePricing, updateCoursePricing, listCoupons, createCoupon,
  toggleCoupon, deleteCoupon, getMarketplaceOverview,
} from "@/lib/teacher-marketplace.functions";

export const Route = createFileRoute("/dashboard-professor/marketplace")({
  component: Page,
  head: () => ({
    meta: [
      { title: "Marketplace · PROVAZ" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

const brl = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function Page() {
  const qc = useQueryClient();
  const overviewFn = useServerFn(getMarketplaceOverview);
  const pricingFn = useServerFn(listCoursePricing);
  const couponsFn = useServerFn(listCoupons);
  const updatePriceFn = useServerFn(updateCoursePricing);
  const createCouponFn = useServerFn(createCoupon);
  const toggleCouponFn = useServerFn(toggleCoupon);
  const deleteCouponFn = useServerFn(deleteCoupon);

  const { data: overview } = useQuery({ queryKey: ["tmk-overview"], queryFn: () => overviewFn(), refetchInterval: 60_000 });
  const { data: pricing } = useQuery({ queryKey: ["tmk-pricing"], queryFn: () => pricingFn() });
  const { data: coupons } = useQuery({ queryKey: ["tmk-coupons"], queryFn: () => couponsFn() });

  const updatePrice = useMutation({
    mutationFn: (v: { course_id: string; price_cents: number; is_free: boolean; original_price_cents: number | null }) =>
      updatePriceFn({ data: v }),
    onSuccess: () => { toast.success("Preço atualizado"); qc.invalidateQueries({ queryKey: ["tmk-pricing"] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  const createCoup = useMutation({
    mutationFn: (v: Parameters<typeof createCouponFn>[0]["data"]) => createCouponFn({ data: v }),
    onSuccess: () => { toast.success("Cupom criado"); qc.invalidateQueries({ queryKey: ["tmk-coupons"] }); setOpenCoupon(false); },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleC = useMutation({
    mutationFn: (v: { id: string; is_active: boolean }) => toggleCouponFn({ data: v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tmk-coupons"] }),
  });

  const delC = useMutation({
    mutationFn: (id: string) => deleteCouponFn({ data: { id } }),
    onSuccess: () => { toast.success("Cupom removido"); qc.invalidateQueries({ queryKey: ["tmk-coupons"] }); },
  });

  const [openCoupon, setOpenCoupon] = useState(false);
  const [couponForm, setCouponForm] = useState({
    code: "", discount_type: "percent" as "percent" | "fixed", discount_value: 10,
    course_id: "" as string, max_uses: "" as string, valid_until: "" as string,
  });

  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherLayout>
        <div className="space-y-6 max-w-7xl">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-300/80">
                MONETIZAÇÃO · MARKETPLACE
              </div>
              <h1 className="text-2xl md:text-3xl font-display font-bold mt-1">
                Preços, cupons e receita
              </h1>
              <p className="text-sm text-white/60 mt-1 max-w-2xl">
                Gerencie o valor dos seus cursos, crie cupons de desconto e acompanhe as vendas.
              </p>
            </div>
            <Dialog open={openCoupon} onOpenChange={setOpenCoupon}>
              <DialogTrigger asChild>
                <Button className="bg-gradient-to-r from-amber-500 to-orange-500 text-black font-semibold">
                  <Plus className="w-4 h-4 mr-1" /> Novo cupom
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Criar cupom de desconto</DialogTitle>
                </DialogHeader>
                <div className="space-y-3">
                  <div>
                    <Label>Código</Label>
                    <Input value={couponForm.code} onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })} placeholder="ENEM2026" />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Tipo</Label>
                      <Select value={couponForm.discount_type} onValueChange={(v) => setCouponForm({ ...couponForm, discount_type: v as "percent" | "fixed" })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="percent">Percentual (%)</SelectItem>
                          <SelectItem value="fixed">Valor fixo (R$)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Valor</Label>
                      <Input type="number" min={1} value={couponForm.discount_value}
                        onChange={(e) => setCouponForm({ ...couponForm, discount_value: Number(e.target.value) })} />
                    </div>
                  </div>
                  <div>
                    <Label>Curso (opcional - vazio = todos)</Label>
                    <Select value={couponForm.course_id || "__all__"} onValueChange={(v) => setCouponForm({ ...couponForm, course_id: v === "__all__" ? "" : v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__all__">Todos os cursos</SelectItem>
                        {(pricing ?? []).map((c) => (
                          <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Limite de usos</Label>
                      <Input type="number" min={1} placeholder="ilimitado" value={couponForm.max_uses}
                        onChange={(e) => setCouponForm({ ...couponForm, max_uses: e.target.value })} />
                    </div>
                    <div>
                      <Label>Válido até</Label>
                      <Input type="datetime-local" value={couponForm.valid_until}
                        onChange={(e) => setCouponForm({ ...couponForm, valid_until: e.target.value })} />
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="ghost" onClick={() => setOpenCoupon(false)}>Cancelar</Button>
                  <Button disabled={createCoup.isPending || !couponForm.code}
                    onClick={() => createCoup.mutate({
                      code: couponForm.code,
                      discount_type: couponForm.discount_type,
                      discount_value: couponForm.discount_value * (couponForm.discount_type === "fixed" ? 100 : 1),
                      course_id: couponForm.course_id || null,
                      max_uses: couponForm.max_uses ? Number(couponForm.max_uses) : null,
                      valid_until: couponForm.valid_until ? new Date(couponForm.valid_until).toISOString() : null,
                    })}>
                    Criar cupom
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>

          {/* KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <TeacherKpi icon={DollarSign} label="Receita total" value={brl(overview?.totalRevenueCents ?? 0)} accent="amber" />
            <TeacherKpi icon={TrendingUp} label="Este mês" value={brl(overview?.monthRevenueCents ?? 0)} accent="emerald" />
            <TeacherKpi icon={ShoppingCart} label="Vendas" value={overview?.totalSales ?? 0} hint={`${overview?.refunds ?? 0} reembolsos`} accent="cyan" />
            <TeacherKpi icon={Receipt} label="Ticket médio" value={brl(overview?.avgTicketCents ?? 0)} accent="violet" />
          </div>

          {/* Charts */}
          <div className="grid lg:grid-cols-3 gap-4">
            <TeacherCard glow="amber" className="p-5 lg:col-span-2">
              <div className="text-xs uppercase tracking-wider text-white/40 font-semibold">Últimos 30 dias</div>
              <div className="text-lg font-display font-semibold mb-3">Receita diária</div>
              <ResponsiveContainer width="100%" height={240}>
                <AreaChart data={overview?.timeseries ?? []}>
                  <defs>
                    <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.5} />
                      <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="date" stroke="rgba(255,255,255,0.4)" fontSize={11} tickFormatter={(v) => v.slice(5)} />
                  <YAxis stroke="rgba(255,255,255,0.4)" fontSize={11} tickFormatter={(v) => `R$${(v / 100).toFixed(0)}`} />
                  <Tooltip contentStyle={{ background: "#0b0b0f", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8 }}
                    formatter={(v: number) => brl(v)} />
                  <Area type="monotone" dataKey="revenue_cents" stroke="#f59e0b" fill="url(#rev)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </TeacherCard>
            <TeacherCard glow="emerald" className="p-5">
              <div className="text-xs uppercase tracking-wider text-white/40 font-semibold">Receita por curso</div>
              <div className="text-lg font-display font-semibold mb-3">Top cursos</div>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={(overview?.revenueByCourse ?? []).slice(0, 5)} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis type="number" stroke="rgba(255,255,255,0.4)" fontSize={11} tickFormatter={(v) => `R$${(v / 100).toFixed(0)}`} />
                  <YAxis type="category" dataKey="title" stroke="rgba(255,255,255,0.4)" fontSize={11} width={90} tickFormatter={(v) => v.slice(0, 14)} />
                  <Tooltip contentStyle={{ background: "#0b0b0f", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8 }}
                    formatter={(v: number) => brl(v)} />
                  <Bar dataKey="revenue_cents" fill="#34d399" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </TeacherCard>
          </div>

          {/* Pricing */}
          <TeacherCard glow="amber" className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <Tag className="w-4 h-4 text-amber-300" />
              <div className="text-lg font-display font-semibold">Preços dos cursos</div>
            </div>
            <div className="space-y-2">
              {(pricing ?? []).length === 0 && (
                <div className="text-white/40 text-sm py-6 text-center">Nenhum curso criado ainda.</div>
              )}
              {(pricing ?? []).map((c) => (
                <PricingRow key={c.id} course={c}
                  onSave={(v) => updatePrice.mutate({ course_id: c.id, ...v })}
                  saving={updatePrice.isPending} />
              ))}
            </div>
          </TeacherCard>

          {/* Coupons */}
          <TeacherCard glow="violet" className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <Ticket className="w-4 h-4 text-violet-300" />
              <div className="text-lg font-display font-semibold">Cupons</div>
              <span className="ml-auto text-xs text-white/50">{overview?.activeCoupons ?? 0} ativos</span>
            </div>
            <div className="space-y-2">
              {(coupons ?? []).length === 0 && (
                <div className="text-white/40 text-sm py-6 text-center">Nenhum cupom criado. Crie o primeiro no botão acima.</div>
              )}
              {(coupons ?? []).map((c) => (
                <div key={c.id} className="flex items-center gap-3 rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2">
                  <div className="w-10 h-10 rounded-lg bg-violet-500/10 border border-violet-400/20 flex items-center justify-center">
                    {c.discount_type === "percent" ? <Percent className="w-4 h-4 text-violet-300" /> : <DollarSign className="w-4 h-4 text-violet-300" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-mono font-semibold">{c.code}</div>
                    <div className="text-[11px] text-white/40">
                      {c.discount_type === "percent" ? `${c.discount_value}% off` : `${brl(c.discount_value)} off`}
                      {" · "}{c.uses_count}{c.max_uses ? `/${c.max_uses}` : ""} usos
                      {c.valid_until ? ` · até ${new Date(c.valid_until).toLocaleDateString("pt-BR")}` : ""}
                    </div>
                  </div>
                  <Switch checked={c.is_active} onCheckedChange={(v) => toggleC.mutate({ id: c.id, is_active: v })} />
                  <Button size="icon" variant="ghost" onClick={() => delC.mutate(c.id)}>
                    <Trash2 className="w-4 h-4 text-red-400" />
                  </Button>
                </div>
              ))}
            </div>
          </TeacherCard>
        </div>
      </TeacherLayout>
    </RoleGuard>
  );
}

function PricingRow({ course, onSave, saving }: {
  course: { id: string; title: string; price_cents: number; original_price_cents: number | null; is_free: boolean; total_students: number; status: string };
  onSave: (v: { price_cents: number; is_free: boolean; original_price_cents: number | null }) => void;
  saving: boolean;
}) {
  const [price, setPrice] = useState((course.price_cents / 100).toFixed(2));
  const [original, setOriginal] = useState(course.original_price_cents ? (course.original_price_cents / 100).toFixed(2) : "");
  const [isFree, setIsFree] = useState(course.is_free);
  return (
    <div className="grid md:grid-cols-[1fr_auto_auto_auto_auto] items-center gap-3 rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2">
      <div className="min-w-0">
        <div className="font-medium truncate">{course.title}</div>
        <div className="text-[11px] text-white/40">
          {course.total_students} alunos · <span className={course.status === "published" ? "text-emerald-300" : ""}>{course.status}</span>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Switch checked={isFree} onCheckedChange={setIsFree} />
        <span className="text-xs text-white/60">Grátis</span>
      </div>
      <div className="flex items-center gap-1">
        <span className="text-xs text-white/40">R$</span>
        <Input className="w-24 h-8" type="number" step="0.01" disabled={isFree} value={price} onChange={(e) => setPrice(e.target.value)} />
      </div>
      <div className="flex items-center gap-1">
        <span className="text-xs text-white/40">de</span>
        <Input className="w-24 h-8" type="number" step="0.01" placeholder="—" disabled={isFree} value={original} onChange={(e) => setOriginal(e.target.value)} />
      </div>
      <Button size="sm" disabled={saving} onClick={() => onSave({
        price_cents: Math.round(Number(price) * 100),
        is_free: isFree,
        original_price_cents: original ? Math.round(Number(original) * 100) : null,
      })}>Salvar</Button>
    </div>
  );
}
