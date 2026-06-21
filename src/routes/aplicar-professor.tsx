// Página de cadastro de professores — formulário completo, autenticado.
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import {
  getMyApplication,
  upsertMyApplication,
  createUploadUrl,
  getSignedFileUrl,
  recordApplicationFile,
} from "@/lib/teacher-applications.functions";
import { toast } from "sonner";
import {
  GraduationCap,
  Upload,
  CheckCircle2,
  Clock,
  XCircle,
  ShieldAlert,
  FileText,
  Video,
  Image as ImageIcon,
  ExternalLink,
  X,
  User,
  Phone,
  Mail,
  Calendar,
  CreditCard,
  IdCard,
} from "lucide-react";

export const Route = createFileRoute("/aplicar-professor")({
  component: ApplyTeacherPage,
  head: () => ({
    meta: [
      { title: "Cadastro de Professor · Norta Academy" },
      {
        name: "description",
        content:
          "Cadastre-se como professor na Norta Academy. Preencha seus dados, envie documentos e dados bancários.",
      },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

type FileKind = "resume" | "video" | "id_front" | "id_back";

type BankInfo = {
  bank_name: string;
  account_type: "corrente" | "poupanca";
  agency: string;
  account: string;
  holder_name: string;
  holder_document: string;
  pix_key: string;
};

const emptyBank: BankInfo = {
  bank_name: "",
  account_type: "corrente",
  agency: "",
  account: "",
  holder_name: "",
  holder_document: "",
  pix_key: "",
};

const IMAGE_PDF_ACCEPT = "image/png,image/jpeg,image/webp,application/pdf";
const IMAGE_ONLY_ACCEPT = "image/png,image/jpeg,image/webp";
const VIDEO_ACCEPT = "video/*";
const ALLOWED_DOC_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
]);
const ALLOWED_IMG_MIMES = new Set(["image/png", "image/jpeg", "image/webp"]);

// Limites por tipo (não exibidos ao usuário)
const SIZE_LIMITS: Record<FileKind, number> = {
  resume: 50 * 1024 * 1024,
  id_front: 20 * 1024 * 1024,
  id_back: 20 * 1024 * 1024,
  video: 200 * 1024 * 1024,
};

async function compressImage(file: File): Promise<File> {
  try {
    if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
    if (file.size < 1.5 * 1024 * 1024) return file;
    const dataUrl: string = await new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result as string);
      r.onerror = () => rej(new Error("read"));
      r.readAsDataURL(file);
    });
    const img: HTMLImageElement = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error("img"));
      i.src = dataUrl;
    });
    const maxDim = 2000;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, w, h);
    const blob: Blob | null = await new Promise((res) =>
      canvas.toBlob((b) => res(b), "image/jpeg", 0.85),
    );
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", {
      type: "image/jpeg",
    });
  } catch {
    return file;
  }
}

function putWithProgress(
  url: string,
  file: File | Blob,
  contentType: string,
  onProgress: (p: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.setRequestHeader("x-upsert", "true");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded / e.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error("Não foi possível enviar o arquivo. Tente novamente."));
    };
    xhr.onerror = () =>
      reject(new Error("Falha de conexão durante o envio. Verifique sua internet."));
    xhr.onabort = () => reject(new Error("Envio cancelado."));
    xhr.send(file);
  });
}

function ApplyTeacherPage() {
  const navigate = useNavigate();
  const [authReady, setAuthReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [email, setEmail] = useState<string>("");

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSignedIn(!!data.session);
      setEmail(data.session?.user.email ?? "");
      setAuthReady(true);
      if (!data.session)
        navigate({
          to: "/auth",
          search: { redirect: "/aplicar-professor" },
          replace: true,
        } as never);
    });
    return () => {
      mounted = false;
    };
  }, [navigate]);

  if (!authReady)
    return (
      <PageShell>
        <div className="text-white/60 text-sm">Carregando…</div>
      </PageShell>
    );
  if (!signedIn) return null;
  return <Inner accountEmail={email} />;
}

function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-[#070A14] text-white">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {children}
      </div>
    </main>
  );
}

function Inner({ accountEmail }: { accountEmail: string }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const fetchApp = useServerFn(getMyApplication);
  const upsertApp = useServerFn(upsertMyApplication);
  const signUpload = useServerFn(createUploadUrl);
  const signView = useServerFn(getSignedFileUrl);
  const recordFile = useServerFn(recordApplicationFile);

  const { data, isLoading } = useQuery({
    queryKey: ["my-teacher-application"],
    queryFn: () => fetchApp(),
  });

  const app = data?.application ?? null;
  const readOnly = !!app && app.status !== "em_analise";

  const [form, setForm] = useState({
    full_name: "",
    birth_date: "",
    sex: "" as "" | BankInfo["account_type"] | "masculino" | "feminino" | "outro" | "prefiro_nao_dizer",
    email: accountEmail,
    phone: "",
    specialty: "",
    experience_years: 0,
    education: "",
    experience_summary: "",
    resume_url: "",
    video_url: "",
    id_front_url: "",
    id_back_url: "",
    bank: emptyBank,
  });
  const [uploads, setUploads] = useState<Record<FileKind, number | null>>({
    resume: null,
    video: null,
    id_front: null,
    id_back: null,
  });

  useEffect(() => {
    setForm((f) => ({ ...f, email: accountEmail || f.email }));
  }, [accountEmail]);

  useEffect(() => {
    if (app) {
      const rawBank = (app.bank_info ?? {}) as Partial<BankInfo>;
      const mergedBank: BankInfo = {
        bank_name: rawBank.bank_name ?? "",
        account_type: rawBank.account_type ?? "corrente",
        agency: rawBank.agency ?? "",
        account: rawBank.account ?? "",
        holder_name: rawBank.holder_name ?? "",
        holder_document: rawBank.holder_document ?? "",
        pix_key: rawBank.pix_key ?? "",
      };
      const links = (app.links ?? {}) as Record<string, string>;
      setForm((f) => ({
        ...f,
        full_name: app.full_name ?? "",
        birth_date: app.birth_date ?? "",
        sex: (app.sex as typeof f.sex) ?? "",
        phone: app.phone ?? "",
        specialty: app.specialty ?? "",
        experience_years: app.experience_years ?? 0,
        education: app.education ?? "",
        experience_summary: app.experience_summary ?? "",
        resume_url: app.resume_url ?? "",
        video_url: app.video_url ?? "",
        id_front_url: links.id_front ?? "",
        id_back_url: links.id_back ?? "",
        bank: mergedBank,
      }));
    }
  }, [app]);

  const save = useMutation({
    mutationFn: () => {
      // Validação client-side adicional — toda leitura é safe contra undefined
      const errors: string[] = [];
      const fullName = (form.full_name ?? "").trim();
      const birth = form.birth_date ?? "";
      const emailVal = (form.email ?? "").trim();
      const phoneDigits = (form.phone ?? "").replace(/\D/g, "");
      const specialty = (form.specialty ?? "").trim();
      const education = (form.education ?? "").trim();
      const summary = (form.experience_summary ?? "").trim();
      const bank = form.bank ?? emptyBank;
      const bankName = (bank.bank_name ?? "").trim();
      const agency = (bank.agency ?? "").trim();
      const account = (bank.account ?? "").trim();
      const holderName = (bank.holder_name ?? "").trim();
      const holderDocDigits = (bank.holder_document ?? "").replace(/\D/g, "");

      if (fullName.length < 3) errors.push("Nome completo inválido.");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(birth))
        errors.push("Data de nascimento obrigatória.");
      if (!form.sex) errors.push("Selecione o sexo.");
      if (!/^\S+@\S+\.\S+$/.test(emailVal)) errors.push("E-mail inválido.");
      if (phoneDigits.length < 8) errors.push("Telefone inválido.");
      if (specialty.length < 2) errors.push("Informe a matéria.");
      if (education.length < 2) errors.push("Informe a formação.");
      if (summary.length < 20)
        errors.push("Resumo do currículo precisa ter pelo menos 20 caracteres.");
      if (!form.id_front_url) errors.push("Envie a frente da identidade.");
      if (!form.id_back_url) errors.push("Envie o verso da identidade.");
      if (bankName.length < 2) errors.push("Banco obrigatório.");
      if (!agency) errors.push("Agência obrigatória.");
      if (!account) errors.push("Conta obrigatória.");
      if (holderName.length < 3) errors.push("Nome do titular obrigatório.");
      if (holderDocDigits.length < 11)
        errors.push("CPF/CNPJ do titular obrigatório.");

      if (errors.length) {
        throw new Error(errors[0]);
      }

      return upsertApp({
        data: {
          full_name: fullName,
          specialty,
          experience_years: Number(form.experience_years) || 0,
          experience_summary: summary,
          education,
          resume_url: form.resume_url || null,
          video_url: form.video_url || null,
          birth_date: birth,
          sex: form.sex as "masculino" | "feminino" | "outro" | "prefiro_nao_dizer",
          phone: (form.phone ?? "").trim(),
          bank_info: {
            bank_name: bankName,
            account_type: bank.account_type ?? "corrente",
            agency,
            account,
            holder_name: holderName,
            holder_document: bank.holder_document ?? "",
            pix_key: bank.pix_key ? bank.pix_key : null,
          },
          links: {
            ...(form.id_front_url ? { id_front: form.id_front_url } : {}),
            ...(form.id_back_url ? { id_back: form.id_back_url } : {}),
          },
        },
      });
    },
    onSuccess: () => {
      toast.success(
        "Solicitação enviada com sucesso! Nossa equipe analisará seus dados e retornará uma resposta em até 7 dias úteis. Agradecemos pelo interesse em fazer parte da Norta Academy.",
        { duration: 8000 }
      );
      qc.invalidateQueries({ queryKey: ["my-teacher-application"] });
      setTimeout(() => {
        navigate({ to: "/aplicar-professor-sucesso" });
      }, 1500);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  async function handleUpload(kind: FileKind, fileInput: File) {
    // Validação de formato (sem mencionar tamanho)
    const isImgKind = kind === "id_front" || kind === "id_back";
    const isVideo = kind === "video";
    if (isVideo) {
      if (!fileInput.type.startsWith("video/")) {
        toast.error("Formato de vídeo não suportado. Envie um arquivo de vídeo.");
        return;
      }
    } else {
      const allowed = isImgKind ? ALLOWED_IMG_MIMES : ALLOWED_DOC_MIMES;
      if (!allowed.has(fileInput.type)) {
        toast.error(
          isImgKind
            ? "Formato não suportado. Envie uma imagem PNG, JPG ou WEBP."
            : "Formato não suportado. Envie PDF ou imagem (PNG/JPG/WEBP).",
        );
        return;
      }
    }

    // Compressão automática para imagens (silenciosa)
    let file = fileInput;
    if (!isVideo && file.type.startsWith("image/")) {
      file = await compressImage(file);
    }

    // Verificação de tamanho (sem expor o limite ao usuário)
    if (file.size > SIZE_LIMITS[kind]) {
      toast.error(
        "Arquivo muito pesado para envio. Tente reduzir a qualidade ou enviar outro arquivo.",
      );
      return;
    }

    setUploads((u) => ({ ...u, [kind]: 0 }));
    try {
      const safe = (file.name ?? "arquivo").replace(/[^\w.\-]/g, "_") || "arquivo";
      const { path, signedUrl } = await signUpload({
        data: { kind, filename: safe },
      });
      await putWithProgress(
        signedUrl,
        file,
        file.type || "application/octet-stream",
        (p) => setUploads((u) => ({ ...u, [kind]: Math.round(p * 100) })),
      );
      const stored = `https://storage.local/${path}`;
      setForm((f) => ({
        ...f,
        ...(kind === "resume" ? { resume_url: stored } : {}),
        ...(kind === "video" ? { video_url: stored } : {}),
        ...(kind === "id_front" ? { id_front_url: stored } : {}),
        ...(kind === "id_back" ? { id_back_url: stored } : {}),
      }));
      try {
        await recordFile({ data: { kind, path, filename: file.name } });
      } catch {
        // histórico opcional — não bloqueia o upload
      }
      toast.success("Arquivo enviado com sucesso.");
    } catch (e) {
      const msg = (e as Error).message || "Não foi possível enviar o arquivo.";
      toast.error(msg);
    } finally {
      setUploads((u) => ({ ...u, [kind]: null }));
    }
  }

  async function openStoredPath(stored: string | null | undefined) {
    if (!stored) {
      toast.error("Arquivo indisponível.");
      return;
    }
    try {
      const path = stored.replace(/^https:\/\/storage\.local\//, "");
      const { url } = await signView({ data: { path } });
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (e) {
      toast.error((e as Error).message || "Não foi possível abrir o arquivo.");
    }
  }

  if (isLoading)
    return (
      <PageShell>
        <div className="text-white/60 text-sm">Carregando…</div>
      </PageShell>
    );

  return (
    <PageShell>
      <header className="flex items-center gap-4 mb-8">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-fuchsia-500 to-violet-500 grid place-items-center shadow-lg">
          <GraduationCap className="w-6 h-6" />
        </div>
        <div>
          <div className="text-[11px] tracking-[0.25em] text-white/40 font-bold">
            CADASTRO
          </div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold">
            Seja Professor na NA
          </h1>
          <p className="text-sm text-white/60 mt-1">
            Preencha o formulário completo. Nossa equipe revisa em até 5 dias úteis.
          </p>
        </div>
      </header>

      {app && <StatusBanner status={app.status} notes={app.review_notes} />}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
        className="space-y-8 mt-6"
        noValidate
      >
        {/* Dados pessoais */}
        <Section
          title="Dados pessoais"
          icon={User}
          description="Informações básicas para contato e identificação."
        >
          <Field label="Nome completo" required>
            <input
              disabled={readOnly}
              required
              maxLength={120}
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className={inputCls}
              placeholder="Ex.: Ana Maria Souza"
            />
          </Field>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Data de nascimento" required>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40 pointer-events-none" />
                <input
                  disabled={readOnly}
                  required
                  type="date"
                  max={new Date().toISOString().slice(0, 10)}
                  value={form.birth_date}
                  onChange={(e) =>
                    setForm({ ...form, birth_date: e.target.value })
                  }
                  className={`${inputCls} pl-9`}
                />
              </div>
            </Field>
            <Field label="Sexo" required>
              <select
                disabled={readOnly}
                required
                value={form.sex}
                onChange={(e) =>
                  setForm({ ...form, sex: e.target.value as typeof form.sex })
                }
                className={inputCls}
              >
                <option value="">Selecione…</option>
                <option value="masculino">Masculino</option>
                <option value="feminino">Feminino</option>
                <option value="outro">Outro</option>
                <option value="prefiro_nao_dizer">Prefiro não dizer</option>
              </select>
            </Field>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="E-mail" required>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40 pointer-events-none" />
                <input
                  disabled
                  required
                  type="email"
                  value={form.email}
                  className={`${inputCls} pl-9 opacity-70`}
                />
              </div>
            </Field>
            <Field label="Telefone (com DDD)" required>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40 pointer-events-none" />
                <input
                  disabled={readOnly}
                  required
                  type="tel"
                  maxLength={20}
                  placeholder="(11) 99999-0000"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className={`${inputCls} pl-9`}
                />
              </div>
            </Field>
          </div>
        </Section>

        {/* Atuação */}
        <Section
          title="Atuação acadêmica"
          icon={GraduationCap}
          description="Conte o que você vai lecionar e seu histórico."
        >
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Matéria que irá lecionar" required>
              <input
                disabled={readOnly}
                required
                maxLength={120}
                placeholder="Ex.: Matemática ENEM"
                value={form.specialty}
                onChange={(e) =>
                  setForm({ ...form, specialty: e.target.value })
                }
                className={inputCls}
              />
            </Field>
            <Field label="Anos de experiência" required>
              <input
                disabled={readOnly}
                required
                type="number"
                min={0}
                max={80}
                value={form.experience_years}
                onChange={(e) =>
                  setForm({
                    ...form,
                    experience_years: Number(e.target.value),
                  })
                }
                className={inputCls}
              />
            </Field>
          </div>
          <Field label="Formação" required>
            <input
              disabled={readOnly}
              required
              maxLength={500}
              placeholder="Ex.: Licenciatura em Matemática — USP"
              value={form.education}
              onChange={(e) => setForm({ ...form, education: e.target.value })}
              className={inputCls}
            />
          </Field>
          <Field label="Currículo profissional (resumo)" required>
            <textarea
              disabled={readOnly}
              required
              minLength={20}
              maxLength={2000}
              rows={5}
              placeholder="Descreva sua trajetória, instituições onde lecionou, áreas de atuação…"
              value={form.experience_summary}
              onChange={(e) =>
                setForm({ ...form, experience_summary: e.target.value })
              }
              className={`${inputCls} resize-y`}
            />
            <span className="text-[11px] text-white/40 mt-1 block">
              {form.experience_summary.length}/2000
            </span>
          </Field>
          <div className="grid sm:grid-cols-2 gap-4">
            <FileSlot
              label="Currículo em PDF (opcional)"
              accept={IMAGE_PDF_ACCEPT}
              kind="resume"
              value={form.resume_url}
              disabled={readOnly}
              icon={FileText}
              progress={uploads.resume}
              onPick={(f) => handleUpload("resume", f)}
              onView={() => openStoredPath(form.resume_url)}
              onClear={() => setForm((s) => ({ ...s, resume_url: "" }))}
              hint="PDF, PNG, JPG ou WEBP"
            />
            <FileSlot
              label="Vídeo de apresentação (opcional)"
              accept={VIDEO_ACCEPT}
              kind="video"
              value={form.video_url}
              disabled={readOnly}
              icon={Video}
              progress={uploads.video}
              onPick={(f) => handleUpload("video", f)}
              onView={() => openStoredPath(form.video_url)}
              onClear={() => setForm((s) => ({ ...s, video_url: "" }))}
              hint="Arquivo de vídeo (MP4, MOV, WEBM…)"
            />
          </div>
        </Section>

        {/* Documento de identidade */}
        <Section
          title="Documento de identidade"
          icon={IdCard}
          description="Envie a foto da sua identidade (RG ou CNH). Aceitamos PNG, JPG, WEBP."
        >
          <div className="grid sm:grid-cols-2 gap-4">
            <FileSlot
              label="Identidade — frente"
              accept={IMAGE_ONLY_ACCEPT}
              kind="id_front"
              value={form.id_front_url}
              disabled={readOnly}
              icon={ImageIcon}
              required
              progress={uploads.id_front}
              onPick={(f) => handleUpload("id_front", f)}
              onView={() => openStoredPath(form.id_front_url)}
              onClear={() => setForm((s) => ({ ...s, id_front_url: "" }))}
              hint="Imagem nítida, sem cortes"
            />
            <FileSlot
              label="Identidade — verso"
              accept={IMAGE_ONLY_ACCEPT}
              kind="id_back"
              value={form.id_back_url}
              disabled={readOnly}
              icon={ImageIcon}
              required
              progress={uploads.id_back}
              onPick={(f) => handleUpload("id_back", f)}
              onView={() => openStoredPath(form.id_back_url)}
              onClear={() => setForm((s) => ({ ...s, id_back_url: "" }))}
              hint="Imagem nítida, sem cortes"
            />
          </div>
        </Section>

        {/* Dados bancários */}
        <Section
          title="Dados bancários para recebimento"
          icon={CreditCard}
          description="Conta para receber pagamentos. Seus dados são protegidos."
        >
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Banco" required>
              <input
                disabled={readOnly}
                required
                maxLength={80}
                placeholder="Ex.: Itaú"
                value={form.bank.bank_name}
                onChange={(e) =>
                  setForm({
                    ...form,
                    bank: { ...form.bank, bank_name: e.target.value },
                  })
                }
                className={inputCls}
              />
            </Field>
            <Field label="Tipo de conta" required>
              <select
                disabled={readOnly}
                required
                value={form.bank.account_type}
                onChange={(e) =>
                  setForm({
                    ...form,
                    bank: {
                      ...form.bank,
                      account_type: e.target.value as "corrente" | "poupanca",
                    },
                  })
                }
                className={inputCls}
              >
                <option value="corrente">Corrente</option>
                <option value="poupanca">Poupança</option>
              </select>
            </Field>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Agência" required>
              <input
                disabled={readOnly}
                required
                maxLength={20}
                placeholder="0000"
                value={form.bank.agency}
                onChange={(e) =>
                  setForm({
                    ...form,
                    bank: { ...form.bank, agency: e.target.value },
                  })
                }
                className={inputCls}
              />
            </Field>
            <Field label="Conta (com dígito)" required>
              <input
                disabled={readOnly}
                required
                maxLength={40}
                placeholder="00000-0"
                value={form.bank.account}
                onChange={(e) =>
                  setForm({
                    ...form,
                    bank: { ...form.bank, account: e.target.value },
                  })
                }
                className={inputCls}
              />
            </Field>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Nome do titular" required>
              <input
                disabled={readOnly}
                required
                maxLength={120}
                value={form.bank.holder_name}
                onChange={(e) =>
                  setForm({
                    ...form,
                    bank: { ...form.bank, holder_name: e.target.value },
                  })
                }
                className={inputCls}
              />
            </Field>
            <Field label="CPF/CNPJ do titular" required>
              <input
                disabled={readOnly}
                required
                maxLength={20}
                placeholder="000.000.000-00"
                value={form.bank.holder_document}
                onChange={(e) =>
                  setForm({
                    ...form,
                    bank: {
                      ...form.bank,
                      holder_document: e.target.value,
                    },
                  })
                }
                className={inputCls}
              />
            </Field>
          </div>
          <Field label="Chave Pix (opcional)">
            <input
              disabled={readOnly}
              maxLength={120}
              placeholder="E-mail, telefone, CPF ou chave aleatória"
              value={form.bank.pix_key}
              onChange={(e) =>
                setForm({
                  ...form,
                  bank: { ...form.bank, pix_key: e.target.value },
                })
              }
              className={inputCls}
            />
          </Field>
        </Section>

        {!readOnly && (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <button
              type="submit"
              disabled={save.isPending}
              className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-gradient-to-r from-fuchsia-500 to-violet-500 font-semibold text-sm shadow-lg shadow-fuchsia-500/20 hover:opacity-90 disabled:opacity-50 transition"
            >
              {save.isPending
                ? "Enviando…"
                : app
                  ? "Atualizar cadastro"
                  : "Enviar cadastro"}
            </button>
            <p className="text-[11px] text-white/40 sm:max-w-md">
              Ao enviar, você confirma que os dados são verdadeiros e autoriza a
              análise pela equipe Norta Academy.
            </p>
          </div>
        )}
      </form>
    </PageShell>
  );
}

const inputCls =
  "w-full bg-white/[0.04] border border-white/10 rounded-lg px-3 py-2.5 text-sm placeholder:text-white/30 focus:outline-none focus:border-fuchsia-500/50 focus:ring-1 focus:ring-fuchsia-500/30 disabled:opacity-60 transition";

function Section({
  title,
  description,
  icon: Icon,
  children,
}: {
  title: string;
  description?: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 sm:p-6 space-y-5">
      <header className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-fuchsia-500/15 border border-fuchsia-500/30 grid place-items-center shrink-0">
          <Icon className="w-4 h-4 text-fuchsia-300" />
        </div>
        <div>
          <h2 className="text-base font-display font-bold">{title}</h2>
          {description && (
            <p className="text-xs text-white/50 mt-0.5">{description}</p>
          )}
        </div>
      </header>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-xs text-white/60 font-medium mb-1.5 block">
        {label} {required && <span className="text-fuchsia-400">*</span>}
      </span>
      {children}
    </label>
  );
}

function FileSlot({
  label,
  accept,
  value,
  disabled,
  required,
  icon: Icon,
  onPick,
  onView,
  onClear,
  hint,
  progress,
}: {
  label: string;
  accept: string;
  kind: FileKind;
  value: string;
  disabled?: boolean;
  required?: boolean;
  icon: React.ComponentType<{ className?: string }>;
  onPick: (f: File) => void;
  onView: () => void;
  onClear: () => void;
  hint?: string;
  progress?: number | null;
}) {
  const hasFile = !!value;
  const fileName = hasFile ? value.split("/").pop() ?? "arquivo" : "";
  const uploading = progress !== null && progress !== undefined;
  return (
    <Field label={label} required={required}>
      {uploading ? (
        <div className="rounded-lg border border-fuchsia-500/30 bg-fuchsia-500/[0.06] p-3 space-y-2">
          <div className="flex items-center gap-2 text-sm">
            <Upload className="w-4 h-4 text-fuchsia-300 animate-pulse shrink-0" />
            <span className="text-white/80 text-xs">
              Enviando arquivo… {progress}%
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-fuchsia-500 to-violet-500 transition-[width] duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      ) : hasFile ? (
        <div
          className={`rounded-lg border border-white/15 bg-white/[0.03] p-3 space-y-2 ${
            disabled ? "opacity-60" : ""
          }`}
        >
          <div className="flex items-center gap-2 text-sm">
            <Icon className="w-4 h-4 text-emerald-300 shrink-0" />
            <span className="text-white/80 truncate" title={fileName}>
              {fileName}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onView}
              className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-md bg-white/5 hover:bg-white/10 text-white/80"
            >
              <ExternalLink className="w-3 h-3" /> Visualizar
            </button>
            {!disabled && (
              <>
                <label className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-md bg-fuchsia-500/15 hover:bg-fuchsia-500/25 text-fuchsia-200 cursor-pointer">
                  <Upload className="w-3 h-3" /> Trocar
                  <input
                    type="file"
                    accept={accept}
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onPick(f);
                      e.currentTarget.value = "";
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={onClear}
                  className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-md bg-rose-500/10 hover:bg-rose-500/20 text-rose-200"
                >
                  <X className="w-3 h-3" /> Remover
                </button>
              </>
            )}
          </div>
        </div>
      ) : (
        <label
          className={`flex flex-col items-center justify-center gap-1 px-3 py-5 rounded-lg border border-dashed border-white/15 bg-white/[0.02] cursor-pointer hover:border-fuchsia-500/40 hover:bg-fuchsia-500/[0.03] text-sm transition ${
            disabled ? "opacity-60 pointer-events-none" : ""
          }`}
        >
          <Upload className="w-5 h-5 text-fuchsia-400" />
          <span className="text-white/70 text-xs">Selecionar arquivo</span>
          {hint && <span className="text-[10px] text-white/40">{hint}</span>}
          <input
            type="file"
            accept={accept}
            className="hidden"
            disabled={disabled}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onPick(f);
              e.currentTarget.value = "";
            }}
          />
        </label>
      )}
    </Field>
  );
}

function StatusBanner({
  status,
  notes,
}: {
  status: "em_analise" | "aprovado" | "rejeitado" | "suspenso";
  notes: string | null;
}) {
  const map = {
    em_analise: {
      icon: Clock,
      color:
        "from-amber-500/20 to-amber-500/5 border-amber-500/30 text-amber-200",
      label: "Em análise",
      desc: "Seu cadastro está sendo avaliado. Você pode atualizar os dados e reenviar enquanto não houver decisão.",
    },
    aprovado: {
      icon: CheckCircle2,
      color:
        "from-emerald-500/20 to-emerald-500/5 border-emerald-500/30 text-emerald-200",
      label: "Aprovado",
      desc: "Parabéns! Acesse o painel do professor.",
    },
    rejeitado: {
      icon: XCircle,
      color: "from-rose-500/20 to-rose-500/5 border-rose-500/30 text-rose-200",
      label: "Rejeitado",
      desc: notes ?? "Seu cadastro não foi aprovado desta vez.",
    },
    suspenso: {
      icon: ShieldAlert,
      color:
        "from-orange-500/20 to-orange-500/5 border-orange-500/30 text-orange-200",
      label: "Suspenso",
      desc: notes ?? "Acesso de professor suspenso. Entre em contato com a equipe.",
    },
  } as const;
  const v = map[status];
  const Icon = v.icon;
  return (
    <div
      className={`rounded-xl border p-4 bg-gradient-to-br ${v.color} flex items-start gap-3`}
    >
      <Icon className="w-5 h-5 mt-0.5" />
      <div>
        <div className="font-semibold text-sm">{v.label}</div>
        <div className="text-xs opacity-90 mt-1">{v.desc}</div>
      </div>
    </div>
  );
}
