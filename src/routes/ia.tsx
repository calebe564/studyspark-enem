import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Sparkles, Send, Bot, User, Brain, Target, Lightbulb,
  TrendingDown, Calendar, Loader2, ImagePlus, Camera, X, ScanLine,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { RequireAuth } from "@/components/RequireAuth";

export const Route = createFileRoute("/ia")({
  head: () => ({
    meta: [
{ title: "Zuri - IA de Estudos · PROVAZ" },
      { name: "description", content: "Converse com a Zuri, a IA de estudos do PROVAZ: ela conhece seu progresso, seu plano e sua meta para orientar cada sessão de estudo." },
      { property: "og:title", content: "Zuri — a IA de estudos do PROVAZ" },
      { property: "og:description", content: "Uma IA que acompanha seu plano de estudos do ENEM e responde com base no seu progresso real." },
      { property: "og:url", content: "https://provazpro.com/ia" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://provazpro.com/ia" }],
  }),
  component: () => (
    <RequireAuth>
      <IAPage />
    </RequireAuth>
  ),
});

type ContentPart = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };
type Msg = { role: "user" | "assistant"; content: string | ContentPart[] };

const MAX_IMAGES = 4;
const MAX_IMG_BYTES = 6 * 1024 * 1024;

const SUGGESTIONS = [
  { icon: ScanLine, label: "Escanear uma questão", prompt: "Vou enviar uma foto de questão. Resolva passo a passo." },
  { icon: Camera, label: "Corrigir minha redação", prompt: "Vou enviar a foto da minha redação manuscrita. Transcreva e corrija pelas 5 competências." },
  { icon: Brain, label: "Explicar conteúdo difícil", prompt: "Errei muitas questões de função do 1º grau. Pode explicar como resolver f(x) = 2x + 3 quando x = 5?" },
  { icon: TrendingDown, label: "Detectar pontos fracos", prompt: "Tenho errado muitas questões de matemática e ciências da natureza. Quais podem ser meus pontos fracos?" },
  { icon: Calendar, label: "Criar plano de estudo", prompt: "Crie um plano de estudo de 7 dias focado em redação e matemática para o ENEM." },
  { icon: Lightbulb, label: "Recomendar revisões", prompt: "O que devo revisar primeiro se quero subir minha nota em humanas?" },
];

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

function IAPage() {
  const navigate = useNavigate();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [images, setImages] = useState<string[]>([]); // data URLs
  const [isLoading, setIsLoading] = useState(false);
  // Limite diário gratuito atingido (20 msgs/dia; Premium é ilimitado).
  const [limitReached, setLimitReached] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const remaining = MAX_IMAGES - images.length;
    if (remaining <= 0) {
      toast.error(`Máximo de ${MAX_IMAGES} imagens por mensagem.`);
      return;
    }
    const picked = Array.from(files).slice(0, remaining);
    const newImgs: string[] = [];
    for (const f of picked) {
      if (!f.type.startsWith("image/")) { toast.error("Apenas imagens."); continue; }
      if (f.size > MAX_IMG_BYTES) { toast.error(`${f.name}: imagem maior que 6MB.`); continue; }
      try { newImgs.push(await fileToDataUrl(f)); } catch { toast.error("Erro ao ler imagem."); }
    }
    if (newImgs.length) setImages((prev) => [...prev, ...newImgs]);
  };

  const send = async (text: string, attachedImages: string[] = images) => {
    const trimmed = text.trim();
    if ((!trimmed && attachedImages.length === 0) || isLoading) return;
    if (limitReached) {
      toast.error("Limite diário gratuito atingido. Assine o Premium para continuar conversando.");
      return;
    }

    const userMsg: Msg = attachedImages.length > 0
      ? {
          role: "user",
          content: [
            ...(trimmed ? [{ type: "text" as const, text: trimmed }] : [{ type: "text" as const, text: "Analise esta imagem." }]),
            ...attachedImages.map((url) => ({ type: "image_url" as const, image_url: { url } })),
          ],
        }
      : { role: "user", content: trimmed };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput("");
    setImages([]);
    setIsLoading(true);

    const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/study-ai`;

    let assistantSoFar = "";
    const upsert = (chunk: string) => {
      assistantSoFar += chunk;
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        if (last?.role === "assistant") {
          return prev.map((m, i) => (i === prev.length - 1 ? { ...m, content: assistantSoFar } : m));
        }
        return [...prev, { role: "assistant", content: assistantSoFar }];
      });
    };

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      // A Zuri exige login: sem sessão não há token de usuário para enviar.
      // (Antes caía para a publishable key, o que permitia uso anônimo.)
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) {
        toast.error("Faça login para conversar com a Zuri.");
        navigate({ to: "/auth", search: { redirect: "/ia" } as Record<string, string> });
        setIsLoading(false);
        return;
      }

      const resp = await fetch(CHAT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        },
        body: JSON.stringify({ messages: newMessages }),
      });

      if (!resp.ok) {
        const errJson = await resp.json().catch(() => null) as { error?: string; limitReached?: boolean } | null;
        if (resp.status === 401) {
          toast.error(errJson?.error ?? "Sua sessão expirou. Faça login novamente.");
          navigate({ to: "/auth", search: { redirect: "/ia" } as Record<string, string> });
        } else if (errJson?.limitReached) {
          setLimitReached(true);
          toast.error(errJson.error ?? "Limite diário gratuito atingido.");
        } else if (resp.status === 429) toast.error("Muitas requisições - aguarde um momento.");
        else toast.error(errJson?.error ?? "Erro ao conectar com a IA.");
        setIsLoading(false);
        return;
      }
      if (!resp.body) throw new Error("No body");

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let done = false;

      while (!done) {
        const { done: d, value } = await reader.read();
        if (d) break;
        buffer += decoder.decode(value, { stream: true });
        let nl;
        while ((nl = buffer.indexOf("\n")) !== -1) {
          let line = buffer.slice(0, nl);
          buffer = buffer.slice(nl + 1);
          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (line.startsWith(":") || line.trim() === "") continue;
          if (!line.startsWith("data: ")) continue;
          const json = line.slice(6).trim();
          if (json === "[DONE]") { done = true; break; }
          try {
            const parsed = JSON.parse(json);
            const content = parsed.choices?.[0]?.delta?.content;
            if (content) upsert(content);
          } catch {
            buffer = line + "\n" + buffer;
            break;
          }
        }
      }
    } catch (e) {
      console.error(e);
      toast.error("Falha na conexão com a IA.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />

      {/* Hero header */}
      <div className="relative border-b border-border/50 bg-gradient-to-br from-primary/5 via-background to-fuchsia-500/5 overflow-hidden">
        <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-fuchsia-500/10 blur-3xl" />
        <div className="relative max-w-4xl mx-auto px-4 py-6 flex items-center gap-4">
          <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-br from-primary via-fuchsia-500 to-orange-500 flex items-center justify-center shadow-lg shadow-primary/30">
            <Sparkles className="w-7 h-7 text-white" strokeWidth={2.5} />
            <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-success border-2 border-background animate-pulse" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-display font-bold">Zuri <span className="sr-only">— Sua IA de Estudos do PROVAZ</span></h1>
              <Badge className="bg-success/15 text-success border-success/30 hover:bg-success/20 gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" /> Online
              </Badge>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground">Sua IA pessoal de estudos - conhece seu progresso e te ajuda de verdade.</p>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        <div className="max-w-4xl mx-auto px-4 py-6 space-y-5">
          {messages.length === 0 ? (
            <div className="space-y-6 py-6">
              <Card className="p-5 border-2 bg-gradient-to-br from-primary/5 via-background to-fuchsia-500/5">
                <div className="flex gap-3">
                  <div className="shrink-0 w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-fuchsia-500 flex items-center justify-center shadow-md">
                    <Bot className="w-5 h-5 text-white" />
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold mb-1">Oi! 👋 Eu sou a Zuri.</p>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      Sua IA pessoal de estudos. Eu conheço seu nome, seu plano, sua meta e seu progresso - então posso explicar questões, sugerir revisões e montar planos sob medida pra você. Comece com uma sugestão abaixo ou me pergunte o que quiser.
                    </p>
                  </div>
                </div>
              </Card>

              <div>
                <div className="flex items-center gap-2 mb-3">
                  <Target className="w-4 h-4 text-primary" />
                  <span className="text-sm font-semibold">Sugestões para começar</span>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  {SUGGESTIONS.map((s) => {
                    const Icon = s.icon;
                    return (
                      <button
                        key={s.label}
                        onClick={() => send(s.prompt)}
                        className="group text-left p-4 rounded-2xl border-2 border-border hover:border-primary/40 hover:shadow-card transition-all bg-card"
                      >
                        <div className="flex items-start gap-3">
                          <div className="shrink-0 w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 group-hover:scale-110 transition-all">
                            <Icon className="w-4 h-4 text-primary" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="font-semibold text-sm mb-1">{s.label}</div>
                            <div className="text-xs text-muted-foreground line-clamp-2">{s.prompt}</div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            messages.map((m, i) => (
              <div key={i} className={cn("flex gap-3 animate-fade-in", m.role === "user" && "flex-row-reverse")}>
                <div className={cn(
                  "shrink-0 w-9 h-9 rounded-xl flex items-center justify-center shadow-md",
                  m.role === "user"
                    ? "bg-muted"
                    : "bg-gradient-to-br from-primary to-fuchsia-500",
                )}>
                  {m.role === "user" ? (
                    <User className="w-4 h-4" />
                  ) : (
                    <Bot className="w-4 h-4 text-white" />
                  )}
                </div>
                <div className={cn(
                  "max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-3",
                  m.role === "user"
                    ? "bg-primary text-primary-foreground rounded-tr-sm"
                    : "bg-card border border-border rounded-tl-sm",
                )}>
                  {(() => {
                    const text = typeof m.content === "string"
                      ? m.content
                      : m.content.filter((p) => p.type === "text").map((p) => (p as { text: string }).text).join("\n");
                    const imgs = typeof m.content === "string"
                      ? []
                      : m.content.filter((p) => p.type === "image_url").map((p) => (p as { image_url: { url: string } }).image_url.url);
                    return (
                      <>
                        {imgs.length > 0 && (
                          <div className={cn("flex flex-wrap gap-2", text && "mb-2")}>
                            {imgs.map((u, k) => (
                              <img key={k} src={u} alt="Anexo" className="max-w-[160px] max-h-40 rounded-lg border border-border/40 object-cover" />
                            ))}
                          </div>
                        )}
                        {m.role === "assistant" ? (
                          <div className="prose prose-sm max-w-none dark:prose-invert prose-p:my-1.5 prose-ul:my-1.5 prose-ol:my-1.5 prose-li:my-0 prose-headings:mt-2 prose-headings:mb-1">
                            <ReactMarkdown>{text || "..."}</ReactMarkdown>
                          </div>
                        ) : (
                          text && <p className="text-sm whitespace-pre-wrap leading-relaxed">{text}</p>
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>
            ))
          )}

          {isLoading && messages[messages.length - 1]?.role === "user" && (
            <div className="flex gap-3 animate-fade-in">
              <div className="shrink-0 w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-fuchsia-500 flex items-center justify-center shadow-md">
                <Bot className="w-4 h-4 text-white" />
              </div>
              <div className="bg-card border border-border rounded-2xl rounded-tl-sm px-4 py-3 flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-primary" />
                <span className="text-sm text-muted-foreground">pensando...</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Composer */}
      <div className="border-t border-border/50 bg-background/80 backdrop-blur sticky bottom-0">
        <div className="max-w-4xl mx-auto px-4 py-3">
          {limitReached && (
            <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
              <Sparkles className="w-5 h-5 shrink-0 text-amber-500" />
              <p className="flex-1 min-w-40 text-sm">
                <span className="font-semibold">Limite diário gratuito atingido (20 mensagens).</span>{" "}
                O limite renova amanhã — ou assine o Premium e converse com a Zuri sem limites.
              </p>
              <Button asChild size="sm">
                <Link to="/pricing">Ver planos Premium</Link>
              </Button>
              <Button variant="outline" size="sm" onClick={() => setLimitReached(false)}>
                Tentar novamente
              </Button>
            </div>
          )}
          {images.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-2 p-2 rounded-xl border border-dashed border-primary/30 bg-primary/5">
              {images.map((u, i) => (
                <div key={i} className="relative group">
                  <img src={u} alt={`anexo ${i + 1}`} className="w-16 h-16 rounded-lg object-cover border border-border" />
                  <button
                    type="button"
                    onClick={() => setImages((prev) => prev.filter((_, k) => k !== i))}
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-background border border-border shadow flex items-center justify-center hover:bg-destructive hover:text-white transition-colors"
                    aria-label="Remover imagem"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
              <span className="self-center text-[11px] text-muted-foreground px-1">{images.length}/{MAX_IMAGES} imagem(ns) · A Zuri vai ler texto, fórmulas e gráficos.</span>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => { handleFiles(e.target.files); e.target.value = ""; }}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => { handleFiles(e.target.files); e.target.value = ""; }}
          />

          <form
            onSubmit={(e) => { e.preventDefault(); send(input); }}
            className="flex items-end gap-2"
          >
            <div className="flex gap-1 pb-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="rounded-xl h-[42px] w-[42px] shrink-0 text-muted-foreground hover:text-primary"
                onClick={() => cameraInputRef.current?.click()}
                disabled={isLoading}
                aria-label="Tirar foto"
                title="Tirar foto (escanear questão/redação)"
              >
                <Camera className="w-5 h-5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="rounded-xl h-[42px] w-[42px] shrink-0 text-muted-foreground hover:text-primary"
                onClick={() => fileInputRef.current?.click()}
                disabled={isLoading}
                aria-label="Enviar imagem"
                title="Enviar imagem"
              >
                <ImagePlus className="w-5 h-5" />
              </Button>
            </div>
            <div className="flex-1 relative">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send(input);
                  }
                }}
                placeholder={images.length > 0 ? "Pergunte algo sobre a imagem (opcional)..." : "Pergunte, peça um plano, ou envie a foto de uma questão/redação..."}
                rows={1}
                className="w-full resize-none rounded-2xl border-2 border-border bg-card px-4 py-3 pr-12 text-sm focus:outline-none focus:border-primary/60 transition-colors max-h-32"
                disabled={isLoading}
              />
            </div>
            <Button
              type="submit"
              disabled={(!input.trim() && images.length === 0) || isLoading || limitReached}
              size="lg"
              className="rounded-2xl shrink-0 h-[50px] w-[50px] p-0 bg-gradient-to-br from-primary to-fuchsia-500 hover:opacity-90 shadow-md shadow-primary/20"
            >
              {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
            </Button>
          </form>
          <p className="text-[10px] text-muted-foreground text-center mt-2">
            A IA pode cometer erros. Confira informações importantes.
          </p>
        </div>
      </div>
    </div>
  );
}
