import { useEffect, useState } from "react";
import { Outlet, Link, createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/sonner";
import { FreeTrialOverlay } from "@/components/FreeTrialOverlay";
import { useSmartNotificationsTrigger } from "@/hooks/useSmartNotificationsTrigger";
import { useOfflineSync } from "@/hooks/useOfflineSync";
import { registerPwa } from "@/lib/pwa-register";
import { SplashScreen } from "@/components/SplashScreen";
import { ThemeProvider } from "@/hooks/useTheme";
import { initErrorLogging } from "@/lib/error-logging";
import { AppErrorBoundary } from "@/components/AppErrorBoundary";
import { CookieConsentBanner } from "@/components/CookieConsentBanner";
import { getServerPublicSupabaseEnv } from "@/integrations/supabase/public-env";

function ErrorLoggingBoot() {
  useEffect(() => {
    initErrorLogging();
  }, []);
  return null;
}

function SmartNotificationsBoot() {
  useSmartNotificationsTrigger();
  return null;
}

function OfflineSyncBoot() {
  useOfflineSync();
  return null;
}

function PwaBoot() {
  useEffect(() => {
    void registerPwa();
  }, []);
  return null;
}

import appCss from "../styles.css?url";
import soraLatin700 from "@fontsource/sora/files/sora-latin-700-normal.woff2?url";
import interLatin400 from "@fontsource/inter/files/inter-latin-400-normal.woff2?url";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "PROVAZ - Estude com estratégia. Evolua. Passe. (ENEM)" },
      {
        name: "description",
        content:
          "Plataforma premium para ENEM, vestibulares e concursos: diagnóstico, plano personalizado, simulados e redações corrigidas para evoluir e passar.",
      },
      { name: "author", content: "PROVAZ" },
      {
        name: "google-site-verification",
        content: "kCHWi2L5YiooQe5_Ri1-tYNeb9XB32D--85uCBA9Aa8",
      },
      {
        name: "google-site-verification",
        content: "1w-CxbyIIxc9gU4Rmo1TvMGvcvFEIo9czhsBbJkssuo",
      },
      { property: "og:title", content: "PROVAZ - Estude com estratégia. Evolua. Passe. (ENEM)" },
      {
        property: "og:description",
        content:
          "Plataforma premium para ENEM, vestibulares e concursos: diagnóstico, plano personalizado, simulados e redações corrigidas para evoluir e passar.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:site", content: "@PROVAZ" },
      { name: "twitter:title", content: "PROVAZ - Estude com estratégia. Evolua. Passe. (ENEM)" },
      {
        name: "twitter:description",
        content:
          "Plataforma premium para ENEM, vestibulares e concursos: diagnóstico, plano personalizado, simulados e redações corrigidas para evoluir e passar.",
      },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap",
      },
      { rel: "icon", type: "image/png", href: "/favicon.png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/provaz-favicon.png" },
      // Preload das fontes críticas do hero (Sora 700 - headline H1 = LCP; Inter 400 - body).
      // fetchpriority="high" prioriza a fonte do LCP no Mobile, reduzindo o tempo até render do texto.
      {
        rel: "preload",
        as: "font",
        type: "font/woff2",
        href: soraLatin700,
        crossOrigin: "anonymous",
        fetchPriority: "high",
      },
      {
        rel: "preload",
        as: "font",
        type: "font/woff2",
        href: interLatin400,
        crossOrigin: "anonymous",
      },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Organization",
              "@id": "https://provazpro.com/#organization",
              name: "PROVAZ",
              url: "https://provazpro.com",
              logo: "https://provazpro.com/provaz-favicon.png",
              description:
                "Plataforma premium de preparação para o ENEM, vestibulares e concursos.",
            },
            {
              "@type": "WebSite",
              "@id": "https://provazpro.com/#website",
              name: "PROVAZ",
              url: "https://provazpro.com",
              inLanguage: "pt-BR",
              publisher: { "@id": "https://provazpro.com/#organization" },
            },
          ],
        }),
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
});

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('norta-theme');var m=window.matchMedia('(prefers-color-scheme: dark)').matches;var d=(t==='dark')||((t==='system'||!t)&&m);var r=document.documentElement;if(d){r.classList.add('dark');r.style.colorScheme='dark';}else{r.classList.remove('dark');r.style.colorScheme='light';}}catch(e){}})();`;

function RootShell({ children }: { children: React.ReactNode }) {
  // CORREÇÃO 2026-12-04 (site fora do ar): o deploy b7325fa1 foi construído
  // sem as variáveis VITE_SUPABASE_* e o cliente quebrava em todas as rotas.
  // O servidor tem essas variáveis (process.env) — injeta os dois valores
  // PÚBLICOS (URL + chave publicável) no HTML para o cliente usar como
  // fallback quando o build não os tiver. O shell só é renderizado no
  // servidor, então não há hydration mismatch. Sem variáveis no servidor,
  // nada é injetado e o comportamento anterior é mantido.
  const serverEnv = getServerPublicSupabaseEnv();
  const envScript = serverEnv
    ? `window.__PROVAZ_ENV__=${JSON.stringify(serverEnv).replace(/</g, "\\u003c")};`
    : null;
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        {envScript ? <script dangerouslySetInnerHTML={{ __html: envScript }} /> : null}
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  // QueryClient instanciado por render-tree (SSR-safe: nunca compartilhado entre requests).
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        {/* Skip links - visíveis ao foco para usuários de teclado/leitor de tela. */}
        <nav aria-label="Atalhos de acessibilidade" className="sr-only focus-within:not-sr-only">
          <ul className="focus-within:fixed focus-within:top-3 focus-within:left-3 focus-within:right-3 focus-within:z-[100] focus-within:flex focus-within:flex-wrap focus-within:gap-2 sm:focus-within:right-auto">
            <li>
              <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:inline-flex focus:items-center focus:px-4 focus:py-2 focus:rounded-lg focus:bg-primary focus:text-primary-foreground focus:shadow-glow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                Pular para o conteúdo principal
              </a>
            </li>
            <li>
              <a
                href="#site-nav"
                className="sr-only focus:not-sr-only focus:inline-flex focus:items-center focus:px-4 focus:py-2 focus:rounded-lg focus:bg-primary focus:text-primary-foreground focus:shadow-glow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                Pular para a navegação
              </a>
            </li>
            <li>
              <a
                href="#site-footer"
                className="sr-only focus:not-sr-only focus:inline-flex focus:items-center focus:px-4 focus:py-2 focus:rounded-lg focus:bg-primary focus:text-primary-foreground focus:shadow-glow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                Pular para o rodapé
              </a>
            </li>
          </ul>
        </nav>
        <SmartNotificationsBoot />
        <OfflineSyncBoot />
        <PwaBoot />
        <ErrorLoggingBoot />
        <SplashScreen />
        <AppErrorBoundary>
          <Outlet />
        </AppErrorBoundary>
        <CookieConsentBanner />
        <FreeTrialOverlay />
        <Toaster richColors position="top-center" />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
