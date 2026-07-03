import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import {
  LayoutDashboard, CalendarDays, FileEdit, Share2, Image as ImageIcon,
  PenTool, LayoutTemplate, Filter, Megaphone, Target, Search as SearchIcon,
  Rss, Users, BarChart3, MessageCircle, Mail, Handshake, Star, TicketPercent,
  FileBarChart, Sparkles, Youtube, Music2,
} from "lucide-react";
import { z } from "zod";

/**
 * Hub de Marketing (CMO) — stubs de todas as áreas previstas na estrutura
 * executiva. Cada seção possui URL própria (?s=slug) e está protegida pelo
 * AdminLayout via RoleGuard (super_admin/admin = CEO/CMO).
 *
 * A arquitetura mantém tudo em uma única rota para facilitar evolução:
 * quando uma área ganhar implementação real, basta promovê-la para um
 * arquivo dedicado em `admin.marketing.<slug>.tsx`.
 */

type Section = {
  slug: string;
  label: string;
  icon: typeof LayoutDashboard;
  group: string;
  description: string;
};

const SECTIONS: Section[] = [
  { slug: "dashboard",    label: "Dashboard de Marketing", icon: LayoutDashboard, group: "Visão geral", description: "KPIs consolidados: CAC, LTV, ROAS, MRR de campanhas." },
  { slug: "planejamento", label: "Planejamento de conteúdo", icon: FileEdit, group: "Conteúdo", description: "Pautas, temas, aprovações e status editorial." },
  { slug: "calendario",   label: "Calendário editorial", icon: CalendarDays, group: "Conteúdo", description: "Agenda de publicações por canal e responsável." },
  { slug: "redes-sociais",label: "Redes sociais", icon: Share2, group: "Conteúdo", description: "Instagram, TikTok, YouTube e X — métricas por canal." },
  { slug: "criativos",    label: "Biblioteca de criativos", icon: ImageIcon, group: "Conteúdo", description: "Peças aprovadas, versões, tags e reuso." },
  { slug: "copywriting",  label: "Copywriting", icon: PenTool, group: "Conteúdo", description: "Templates, headlines testadas e briefings." },
  { slug: "landing-pages",label: "Landing Pages", icon: LayoutTemplate, group: "Aquisição", description: "Páginas de captura, A/B tests e conversão." },
  { slug: "funis",        label: "Funis de vendas", icon: Filter, group: "Aquisição", description: "Etapas, taxa de conversão e drop-off." },
  { slug: "campanhas",    label: "Campanhas", icon: Megaphone, group: "Aquisição", description: "Visão unificada de campanhas ativas." },
  { slug: "meta-ads",     label: "Meta Ads", icon: Target, group: "Mídia paga", description: "Facebook e Instagram Ads — investimento e retorno." },
  { slug: "google-ads",   label: "Google Ads", icon: Youtube, group: "Mídia paga", description: "Search, Display e YouTube Ads." },
  { slug: "tiktok-ads",   label: "TikTok Ads", icon: Music2, group: "Mídia paga", description: "Campanhas na TikTok Ads Manager." },
  { slug: "seo",          label: "SEO", icon: SearchIcon, group: "Orgânico", description: "Palavras-chave, posições e tráfego orgânico." },
  { slug: "blog",         label: "Blog", icon: Rss, group: "Orgânico", description: "Posts, autores e desempenho editorial." },
  { slug: "crm",          label: "CRM", icon: Users, group: "Relacionamento", description: "Leads, oportunidades e pipeline comercial." },
  { slug: "analytics",    label: "Analytics", icon: BarChart3, group: "Análise", description: "Eventos, funil e coortes de usuários." },
  { slug: "whatsapp",     label: "WhatsApp Marketing", icon: MessageCircle, group: "Relacionamento", description: "Broadcast, automações e templates aprovados." },
  { slug: "email",        label: "E-mail Marketing", icon: Mail, group: "Relacionamento", description: "Newsletters, segmentações e réguas." },
  { slug: "afiliados",    label: "Programa de afiliados", icon: Handshake, group: "Parcerias", description: "Parceiros, comissões e performance." },
  { slug: "influencers",  label: "Influenciadores", icon: Star, group: "Parcerias", description: "Curadoria, contratos e resultados por criador." },
  { slug: "cupons",       label: "Cupons promocionais", icon: TicketPercent, group: "Aquisição", description: "Cupons ativos, resgates e receita atribuída." },
  { slug: "relatorios",   label: "Relatórios de Marketing", icon: FileBarChart, group: "Análise", description: "Relatórios executivos consolidados." },
];

const searchSchema = z.object({ s: z.string().optional() });

export const Route = createFileRoute("/admin/marketing")({
  validateSearch: searchSchema,
  component: MarketingHub,
  head: () => ({
    meta: [
      { title: "Marketing · CMO · Norta Academy" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function MarketingHub() {
  const { s } = useSearch({ from: "/admin/marketing" });
  const active = SECTIONS.find((sec) => sec.slug === s) ?? null;

  if (active) return <SectionStub section={active} />;

  const groups = Array.from(new Set(SECTIONS.map((sec) => sec.group)));

  return (
    <div className="p-6 space-y-8">
      <header className="space-y-2">
        <div className="inline-flex items-center gap-2 text-[10px] tracking-[0.25em] text-fuchsia-300 font-bold">
          <Sparkles className="w-3 h-3" /> CMO — CHIEF MARKETING OFFICER
        </div>
        <h1 className="text-2xl font-bold text-white">Central de Marketing</h1>
        <p className="text-sm text-white/60 max-w-2xl">
          Acesso executivo às operações de marketing. Todas as áreas abaixo estão
          disponíveis para o CMO e o CEO.
        </p>
      </header>

      {groups.map((group) => (
        <section key={group} className="space-y-3">
          <h2 className="text-[11px] tracking-[0.2em] text-white/40 font-bold uppercase">{group}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {SECTIONS.filter((sec) => sec.group === group).map((sec) => {
              const Icon = sec.icon;
              return (
                <Link
                  key={sec.slug}
                  to="/admin/marketing"
                  search={{ s: sec.slug }}
                  className="group rounded-xl border border-white/10 bg-white/[0.02] hover:bg-white/[0.05] hover:border-fuchsia-400/30 p-4 transition-all"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-fuchsia-500/20 to-blue-500/20 grid place-items-center border border-white/5">
                      <Icon className="w-4 h-4 text-fuchsia-300" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold text-white group-hover:text-fuchsia-100">{sec.label}</div>
                      <div className="text-[11.5px] text-white/50 mt-0.5">{sec.description}</div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

function SectionStub({ section }: { section: Section }) {
  const Icon = section.icon;
  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-2 text-xs text-white/40">
        <Link to="/admin/marketing" className="hover:text-white">Marketing</Link>
        <span>/</span>
        <span className="text-white/80">{section.label}</span>
      </div>

      <header className="flex items-start gap-4">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-fuchsia-500/20 to-blue-500/20 grid place-items-center border border-white/10">
          <Icon className="w-5 h-5 text-fuchsia-300" />
        </div>
        <div>
          <div className="text-[10px] tracking-[0.25em] text-white/40 font-bold">{section.group.toUpperCase()}</div>
          <h1 className="text-2xl font-bold text-white">{section.label}</h1>
          <p className="text-sm text-white/60 mt-1 max-w-2xl">{section.description}</p>
        </div>
      </header>

      <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-10 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-fuchsia-500/10 border border-fuchsia-400/20 text-[11px] font-semibold text-fuchsia-200">
          Em construção
        </div>
        <h3 className="mt-4 text-lg font-semibold text-white">Área reservada</h3>
        <p className="mt-2 text-sm text-white/50 max-w-md mx-auto">
          Este módulo faz parte da estrutura executiva do CMO e está pronto para
          receber implementação. A rota já respeita o controle de acesso (RBAC).
        </p>
      </div>
    </div>
  );
}
