import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Logo } from "@/components/Logo";
import { toast } from "sonner";
import {
  Building2,
  User,
  Users,
  FileCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from "lucide-react";
import {
  listSchoolPlans,
  recommendSchoolPlan,
  type SchoolPlan,
} from "@/lib/school-plans.functions";
import { checkSchoolCnpjAvailable, submitSchoolRequest } from "@/lib/school-requests.functions";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/sou-escola")({
  head: () => ({
    meta: [
      { title: "Sou escola - PROVAZ" },
      {
        name: "description",
        content: "Leve a PROVAZ para sua escola. Planos por quantidade de alunos, 30 dias grátis.",
      },
    ],
  }),
  component: SouEscolaPage,
});

const STEPS = [
  { key: "school", label: "Escola", icon: Building2 },
  { key: "director", label: "Diretor", icon: User },
  { key: "plan", label: "Plano", icon: Users },
  { key: "review", label: "Revisão", icon: FileCheck },
] as const;

function fmtBRL(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatCnpj(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 14);
  return d
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2");
}

const BR_STATES = [
  "AC",
  "AL",
  "AP",
  "AM",
  "BA",
  "CE",
  "DF",
  "ES",
  "GO",
  "MA",
  "MT",
  "MS",
  "MG",
  "PA",
  "PB",
  "PR",
  "PE",
  "PI",
  "RJ",
  "RN",
  "RS",
  "RO",
  "RR",
  "SC",
  "SP",
  "SE",
  "TO",
];

type SchoolForm = {
  cnpj: string;
  legalName: string;
  tradeName: string;
  institutionalEmail: string;
  phone: string;
  zip: string;
  street: string;
  number: string;
  complement: string;
  district: string;
  city: string;
  state: string;
  website: string;
};

type DirectorForm = {
  fullName: string;
  cpf: string;
  email: string;
  phone: string;
  roleTitle: string;
};

const EMPTY_SCHOOL: SchoolForm = {
  cnpj: "",
  legalName: "",
  tradeName: "",
  institutionalEmail: "",
  phone: "",
  zip: "",
  street: "",
  number: "",
  complement: "",
  district: "",
  city: "",
  state: "",
  website: "",
};

const EMPTY_DIRECTOR: DirectorForm = {
  fullName: "",
  cpf: "",
  email: "",
  phone: "",
  roleTitle: "",
};

function SouEscolaPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [step, setStep] = useState(0);
  const [school, setSchool] = useState<SchoolForm>(EMPTY_SCHOOL);
  const [director, setDirector] = useState<DirectorForm>(EMPTY_DIRECTOR);
  const [studentCount, setStudentCount] = useState("");
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">("annual");
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const fetchPlans = useServerFn(listSchoolPlans);
  const fetchRecommend = useServerFn(recommendSchoolPlan);
  const checkCnpj = useServerFn(checkSchoolCnpjAvailable);
  const submitRequest = useServerFn(submitSchoolRequest);

  const { data: plansData } = useQuery({
    queryKey: ["school-plans"],
    queryFn: () => fetchPlans({ data: undefined }),
  });
  const plans = plansData?.plans ?? [];

  const [recommended, setRecommended] = useState<SchoolPlan | null>(null);
  useEffect(() => {
    const n = Number(studentCount);
    if (!studentCount || !Number.isInteger(n) || n < 1) {
      setRecommended(null);
      return;
    }
    let active = true;
    fetchRecommend({ data: { studentCount: n } }).then((r) => {
      if (active) {
        setRecommended(r.plan);
        setSelectedPlanId((prev) => prev ?? r.plan?.id ?? null);
      }
    });
    return () => {
      active = false;
    };
  }, [studentCount, fetchRecommend]);

  const selectedPlan = plans.find((p) => p.id === selectedPlanId) ?? recommended;

  const priceCents = selectedPlan
    ? billingCycle === "monthly"
      ? selectedPlan.price_monthly_cents
      : selectedPlan.price_annual_cents
    : null;

  const canGoSchool = useMemo(() => {
    return (
      school.cnpj.replace(/\D/g, "").length === 14 &&
      school.legalName.trim().length > 1 &&
      school.tradeName.trim().length > 1 &&
      /\S+@\S+\.\S+/.test(school.institutionalEmail) &&
      school.phone.trim().length >= 8 &&
      school.zip.trim().length >= 8 &&
      school.street.trim().length > 1 &&
      school.number.trim().length > 0 &&
      school.district.trim().length > 1 &&
      school.city.trim().length > 1 &&
      school.state.length === 2
    );
  }, [school]);

  const schoolValidationMessages = useMemo(() => {
    const msgs: string[] = [];
    if (school.cnpj.replace(/\D/g, "").length !== 14) msgs.push("CNPJ precisa ter 14 dígitos");
    if (school.legalName.trim().length <= 1) msgs.push("Razão social é obrigatória");
    if (school.tradeName.trim().length <= 1) msgs.push("Nome da escola é obrigatório");
    if (!/\S+@\S+\.\S+/.test(school.institutionalEmail))
      msgs.push("E-mail institucional inválido (ex: contato@suaescola.com.br)");
    if (school.phone.trim().length < 8) msgs.push("Telefone é obrigatório");
    if (school.zip.trim().length < 8) msgs.push("CEP precisa ter 8 dígitos");
    if (school.street.trim().length <= 1) msgs.push("Endereço é obrigatório");
    if (school.number.trim().length === 0) msgs.push("Número é obrigatório");
    if (school.district.trim().length <= 1) msgs.push("Bairro é obrigatório");
    if (school.city.trim().length <= 1) msgs.push("Cidade é obrigatória");
    if (school.state.length !== 2) msgs.push("Selecione o estado");
    if (school.website && !/^https?:\/\//.test(school.website))
      msgs.push("Site deve começar com http:// ou https://");
    return msgs;
  }, [school]);

  const canGoDirector = useMemo(() => {
    return (
      director.fullName.trim().length > 1 &&
      director.cpf.replace(/\D/g, "").length >= 11 &&
      /\S+@\S+\.\S+/.test(director.email) &&
      director.phone.trim().length >= 8
    );
  }, [director]);

  const canGoPlan = useMemo(() => {
    return !!selectedPlanId && Number(studentCount) >= 1;
  }, [selectedPlanId, studentCount]);

  const [cnpjError, setCnpjError] = useState<string | null>(null);
  const [checkingCnpj, setCheckingCnpj] = useState(false);

  const goNext = async () => {
    if (step === 0) {
      setCheckingCnpj(true);
      setCnpjError(null);
      try {
        const r = await checkCnpj({ data: { cnpj: school.cnpj } });
        if (!r.available) {
          setCnpjError("Este CNPJ já está cadastrado ou é inválido.");
          setCheckingCnpj(false);
          return;
        }
      } finally {
        setCheckingCnpj(false);
      }
    }
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  // Aceita "www.escola.com.br" e completa o endereço, em vez de recusar o
  // formulário inteiro no envio final.
  const normalizeWebsite = (raw: string): string | undefined => {
    const value = raw.trim();
    if (!value) return undefined;
    return /^https?:\/\//i.test(value) ? value : `https://${value}`;
  };

  const handleSubmit = async () => {
    if (!selectedPlan || !termsAccepted) return;
    setSubmitting(true);
    try {
      await submitRequest({
        data: {
          planId: selectedPlan.id,
          billingCycle,
          studentCountDeclared: Number(studentCount),
          schoolData: {
            cnpj: school.cnpj,
            legalName: school.legalName,
            tradeName: school.tradeName,
            institutionalEmail: school.institutionalEmail,
            phone: school.phone,
            zip: school.zip,
            street: school.street,
            number: school.number,
            complement: school.complement || undefined,
            district: school.district,
            city: school.city,
            state: school.state,
            website: normalizeWebsite(school.website),
          },
          directorData: {
            fullName: director.fullName,
            cpf: director.cpf,
            email: director.email,
            phone: director.phone,
            roleTitle: director.roleTitle || undefined,
          },
          termsAccepted: true,
        },
      });
      setDone(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao enviar solicitação");
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <Card className="p-8 max-w-md w-full text-center">
          <Logo className="justify-center mb-4" />
          <h1 className="text-xl font-bold mb-2">Entre para continuar</h1>
          <p className="text-sm text-muted-foreground mb-5">
            Para solicitar acesso da PROVAZ para sua escola, primeiro crie ou entre na sua conta.
          </p>
          <Button asChild className="w-full">
            <Link to="/auth" search={{ redirect: "/sou-escola" }}>
              Entrar ou criar conta
            </Link>
          </Button>
        </Card>
      </div>
    );
  }

  if (done) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <Card className="p-8 max-w-md w-full text-center">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 text-emerald-500 mx-auto flex items-center justify-center">
            <Check className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold mt-4">Solicitação enviada!</h1>
          <p className="text-sm text-muted-foreground mt-2">
            Nossa equipe vai analisar os dados da {school.tradeName} e retornar em breve pelo e-mail{" "}
            {school.institutionalEmail}. Nenhuma cobrança foi feita.
          </p>
          <Button asChild className="w-full mt-6">
            <Link to="/dashboard">Voltar ao painel</Link>
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/20">
      <header className="border-b bg-card">
        <div className="max-w-3xl mx-auto px-4 py-4">
          <Logo iconSize={32} />
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8 sm:py-12">
        <h1 className="text-2xl sm:text-3xl font-bold text-center">
          Leve a PROVAZ para sua escola
        </h1>
        <p className="text-muted-foreground text-center mt-2 text-sm sm:text-base">
          30 dias grátis. Você só será cobrado depois do período gratuito.
        </p>

        {/* Stepper */}
        <div className="flex items-center justify-center gap-2 mt-8 mb-8">
          {STEPS.map((s, i) => (
            <div key={s.key} className="flex items-center">
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-semibold border-2 transition-colors ${
                  i < step
                    ? "bg-primary border-primary text-primary-foreground"
                    : i === step
                      ? "border-primary text-primary"
                      : "border-border text-muted-foreground"
                }`}
              >
                {i < step ? <Check className="w-4 h-4" /> : <s.icon className="w-4 h-4" />}
              </div>
              {i < STEPS.length - 1 && (
                <div
                  className={`w-8 sm:w-16 h-0.5 mx-1 ${i < step ? "bg-primary" : "bg-border"}`}
                />
              )}
            </div>
          ))}
        </div>

        <Card className="p-5 sm:p-8">
          {step === 0 && (
            <div className="space-y-4">
              <h2 className="font-semibold text-lg">Dados da escola</h2>
              <div>
                <Label htmlFor="cnpj">CNPJ</Label>
                <Input
                  id="cnpj"
                  value={school.cnpj}
                  onChange={(e) => setSchool({ ...school, cnpj: formatCnpj(e.target.value) })}
                  placeholder="00.000.000/0000-00"
                />
                {cnpjError && <p className="text-xs text-destructive mt-1">{cnpjError}</p>}
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="legalName">Razão social</Label>
                  <Input
                    id="legalName"
                    value={school.legalName}
                    onChange={(e) => setSchool({ ...school, legalName: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="tradeName">Nome da escola</Label>
                  <Input
                    id="tradeName"
                    value={school.tradeName}
                    onChange={(e) => setSchool({ ...school, tradeName: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="institutionalEmail">E-mail institucional</Label>
                  <Input
                    id="institutionalEmail"
                    type="email"
                    value={school.institutionalEmail}
                    onChange={(e) => setSchool({ ...school, institutionalEmail: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="phone">Telefone</Label>
                  <Input
                    id="phone"
                    value={school.phone}
                    onChange={(e) => setSchool({ ...school, phone: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="zip">CEP</Label>
                  <Input
                    id="zip"
                    value={school.zip}
                    onChange={(e) => setSchool({ ...school, zip: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="street">Endereço</Label>
                  <Input
                    id="street"
                    value={school.street}
                    onChange={(e) => setSchool({ ...school, street: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="number">Número</Label>
                  <Input
                    id="number"
                    value={school.number}
                    onChange={(e) => setSchool({ ...school, number: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="complement">Complemento</Label>
                  <Input
                    id="complement"
                    value={school.complement}
                    onChange={(e) => setSchool({ ...school, complement: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="district">Bairro</Label>
                  <Input
                    id="district"
                    value={school.district}
                    onChange={(e) => setSchool({ ...school, district: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <Label htmlFor="city">Cidade</Label>
                  <Input
                    id="city"
                    value={school.city}
                    onChange={(e) => setSchool({ ...school, city: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="state">Estado</Label>
                  <select
                    id="state"
                    value={school.state}
                    onChange={(e) => setSchool({ ...school, state: e.target.value })}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="">UF</option>
                    {BR_STATES.map((uf) => (
                      <option key={uf} value={uf}>
                        {uf}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <Label htmlFor="website">Site (opcional)</Label>
                <Input
                  id="website"
                  value={school.website}
                  onChange={(e) => setSchool({ ...school, website: e.target.value })}
                  placeholder="https://"
                />
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <h2 className="font-semibold text-lg">Dados do diretor(a)</h2>
              <p className="text-sm text-muted-foreground">
                Este e-mail será usado para o login no Painel Escolar.
              </p>
              <div>
                <Label htmlFor="dFullName">Nome completo</Label>
                <Input
                  id="dFullName"
                  value={director.fullName}
                  onChange={(e) => setDirector({ ...director, fullName: e.target.value })}
                />
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="dCpf">CPF</Label>
                  <Input
                    id="dCpf"
                    value={director.cpf}
                    onChange={(e) => setDirector({ ...director, cpf: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="dRole">Cargo</Label>
                  <Input
                    id="dRole"
                    value={director.roleTitle}
                    onChange={(e) => setDirector({ ...director, roleTitle: e.target.value })}
                    placeholder="Diretor(a)"
                  />
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="dEmail">E-mail</Label>
                  <Input
                    id="dEmail"
                    type="email"
                    value={director.email}
                    onChange={(e) => setDirector({ ...director, email: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="dPhone">Telefone</Label>
                  <Input
                    id="dPhone"
                    value={director.phone}
                    onChange={(e) => setDirector({ ...director, phone: e.target.value })}
                  />
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <h2 className="font-semibold text-lg">Quantos alunos sua escola possui?</h2>
              <Input
                type="number"
                min={1}
                value={studentCount}
                onChange={(e) => setStudentCount(e.target.value)}
                placeholder="Ex: 385"
                className="max-w-xs"
              />

              {recommended && (
                <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
                  <p className="text-xs text-muted-foreground">Plano recomendado</p>
                  <p className="font-semibold">{recommended.name}</p>
                </div>
              )}

              <div>
                <div className="flex items-center gap-2 mb-3">
                  <button
                    type="button"
                    onClick={() => setBillingCycle("monthly")}
                    className={`text-sm px-3 py-1.5 rounded-lg border ${billingCycle === "monthly" ? "border-primary bg-primary/10 text-primary" : "border-border"}`}
                  >
                    Mensal
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillingCycle("annual")}
                    className={`text-sm px-3 py-1.5 rounded-lg border ${billingCycle === "annual" ? "border-primary bg-primary/10 text-primary" : "border-border"}`}
                  >
                    Anual (com desconto)
                  </button>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  {plans.map((p) => {
                    const price =
                      billingCycle === "monthly" ? p.price_monthly_cents : p.price_annual_cents;
                    const active = selectedPlanId === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedPlanId(p.id)}
                        className={`text-left p-4 rounded-xl border-2 transition-colors relative ${
                          active
                            ? "border-primary bg-primary/5"
                            : "border-border hover:border-primary/40"
                        }`}
                      >
                        {p.is_featured && (
                          <span className="absolute -top-2.5 right-3 text-[10px] font-bold bg-primary text-primary-foreground px-2 py-0.5 rounded-full">
                            MAIS CONTRATADO
                          </span>
                        )}
                        <p className="font-semibold text-sm">{p.name}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {p.student_limit ? `Até ${p.student_limit} alunos` : "751+ alunos"}
                        </p>
                        <p className="font-bold mt-2">
                          {p.is_custom_quote
                            ? "Sob consulta"
                            : `${fmtBRL(price ?? 0)}${billingCycle === "monthly" ? "/mês" : "/ano"}`}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 3 && selectedPlan && (
            <div className="space-y-5">
              <h2 className="font-semibold text-lg">Revisão</h2>
              <div className="rounded-xl border p-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Escola</span>
                  <span className="font-medium">{school.tradeName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Diretor(a)</span>
                  <span className="font-medium">{director.fullName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Plano</span>
                  <span className="font-medium">{selectedPlan.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Alunos declarados</span>
                  <span className="font-medium">{studentCount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Periodicidade</span>
                  <span className="font-medium">
                    {billingCycle === "monthly" ? "Mensal" : "Anual"}
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-1 text-sm">
                <div className="flex justify-between">
                  <span>Hoje</span>
                  <span className="font-bold">R$ 0,00</span>
                </div>
                <div className="flex justify-between">
                  <span>Período gratuito</span>
                  <span className="font-medium">30 dias</span>
                </div>
                <div className="flex justify-between">
                  <span>Valor após o período gratuito</span>
                  <span className="font-bold">
                    {selectedPlan.is_custom_quote ? "Sob consulta" : fmtBRL(priceCents ?? 0)}
                    {!selectedPlan.is_custom_quote &&
                      (billingCycle === "monthly" ? "/mês" : "/ano")}
                  </span>
                </div>
              </div>

              <p className="text-xs text-muted-foreground">
                Nesta etapa a solicitação é enviada para análise da nossa equipe. O cadastro do
                cartão para o início da cobrança automática (somente após os 30 dias gratuitos)
                acontece depois da aprovação.
              </p>

              <div className="flex items-start gap-2">
                <Checkbox
                  id="terms"
                  checked={termsAccepted}
                  onCheckedChange={(v) => setTermsAccepted(!!v)}
                />
                <Label htmlFor="terms" className="text-xs leading-snug font-normal">
                  Li e concordo com os{" "}
                  <Link to="/termos" className="underline text-primary" target="_blank">
                    Termos de Uso
                  </Link>{" "}
                  e autorizo o início da análise da solicitação de contratação para{" "}
                  {school.tradeName || "minha escola"}.
                </Label>
              </div>
            </div>
          )}

          {step === 0 && !canGoSchool && schoolValidationMessages.length > 0 && (
            <div className="mt-6 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
              <p className="text-xs font-medium text-amber-700 dark:text-amber-400 mb-1.5">
                Corrija antes de continuar:
              </p>
              <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
                {schoolValidationMessages.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex items-center justify-between mt-8 pt-5 border-t">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0}
            >
              <ChevronLeft className="w-4 h-4 mr-1" /> Voltar
            </Button>

            {step < STEPS.length - 1 ? (
              <Button
                type="button"
                onClick={goNext}
                disabled={
                  checkingCnpj ||
                  (step === 0 && !canGoSchool) ||
                  (step === 1 && !canGoDirector) ||
                  (step === 2 && !canGoPlan)
                }
              >
                {checkingCnpj ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : null}
                Continuar <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            ) : (
              <Button
                type="button"
                onClick={handleSubmit}
                disabled={!termsAccepted || submitting}
                className="bg-gradient-cta"
              >
                {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                Começar 30 dias grátis
              </Button>
            )}
          </div>
        </Card>
      </main>
    </div>
  );
}
