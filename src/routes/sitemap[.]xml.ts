import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

const BASE_URL = "https://provazpro.com";

interface SitemapEntry {
  path: string;
  changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: string;
}

const entries: SitemapEntry[] = [
  { path: "/", changefreq: "weekly", priority: "1.0" },
  { path: "/pricing", changefreq: "weekly", priority: "0.9" },
  { path: "/diagnostico", changefreq: "monthly", priority: "0.9" },
  { path: "/simulados", changefreq: "weekly", priority: "0.8" },
  { path: "/ia", changefreq: "monthly", priority: "0.7" },
  { path: "/comunidade", changefreq: "daily", priority: "0.7" },
  { path: "/marketplace", changefreq: "weekly", priority: "0.7" },
  { path: "/aplicar-professor", changefreq: "monthly", priority: "0.5" },
  { path: "/termos", changefreq: "yearly", priority: "0.3" },
  { path: "/privacidade", changefreq: "yearly", priority: "0.3" },
];

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const base = BASE_URL;

        // Cursos publicados entram no sitemap (antes só as páginas fixas):
        // cada curso é uma página pública de venda (/curso/<slug>).
        let coursePaths: string[] = [];
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data } = await supabaseAdmin
            .from("courses")
            .select("slug")
            .eq("status", "published")
            .limit(500);
          coursePaths = (data ?? [])
            .map((c) => (c.slug as string | null) ?? "")
            .filter(Boolean)
            .map((slug) => `/curso/${slug}`);
        } catch {
          // Sem acesso ao banco aqui, o sitemap segue só com as fixas.
          coursePaths = [];
        }

        const urls = [...entries, ...coursePaths.map((path) => ({ path, changefreq: "weekly" as const, priority: "0.6" }))].map((e) =>
          [
            `  <url>`,
            `    <loc>${base}${e.path}</loc>`,
            e.changefreq ? `    <changefreq>${e.changefreq}</changefreq>` : null,
            e.priority ? `    <priority>${e.priority}</priority>` : null,
            `  </url>`,
          ]
            .filter(Boolean)
            .join("\n"),
        );

        const xml = [
          `<?xml version="1.0" encoding="UTF-8"?>`,
          `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
          ...urls,
          `</urlset>`,
        ].join("\n");

        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml",
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
