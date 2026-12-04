/**
 * Correção do fora do ar de 2026-12-04 (Provas Pro): o deploy b7325fa1 foi
 * construído sem VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY e o
 * cliente Supabase lançava "Missing Supabase environment variable(s)" no
 * primeiro acesso, quebrando TODAS as rotas no navegador.
 *
 * Cobertura dos helpers de config pública (public-env.ts): fallback via
 * window.__PROVAZ_ENV__ (injetado pelo servidor no SSR) e detecção do
 * erro para o error boundary do router mostrar a causa exata.
 */
import { describe, it, expect, afterEach, vi } from "vitest";
import {
  getPublicSupabaseEnv,
  getServerPublicSupabaseEnv,
  isMissingSupabaseEnvError,
} from "@/integrations/supabase/public-env";

const REAL_ENV = {
  url: process.env.SUPABASE_URL,
  key: process.env.SUPABASE_PUBLISHABLE_KEY,
};

afterEach(() => {
  // Restaura window/process.env ao estado original entre testes.
  vi.unstubAllGlobals();
  if (REAL_ENV.url === undefined) delete process.env.SUPABASE_URL;
  else process.env.SUPABASE_URL = REAL_ENV.url;
  if (REAL_ENV.key === undefined) delete process.env.SUPABASE_PUBLISHABLE_KEY;
  else process.env.SUPABASE_PUBLISHABLE_KEY = REAL_ENV.key;
});

describe("isMissingSupabaseEnvError", () => {
  it("detecta o erro de variáveis do Supabase ausentes", () => {
    expect(
      isMissingSupabaseEnvError(
        new Error(
          "Missing Supabase environment variable(s): SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY. Connect Supabase in Lovable Cloud.",
        ),
      ),
    ).toBe(true);
  });
  it("não confunde outros erros com falta de env", () => {
    expect(isMissingSupabaseEnvError(new Error("NetworkError"))).toBe(false);
    expect(isMissingSupabaseEnvError("Missing Supabase environment variable(s)")).toBe(false);
    expect(isMissingSupabaseEnvError(null)).toBe(false);
    expect(isMissingSupabaseEnvError(undefined)).toBe(false);
  });
});

describe("getPublicSupabaseEnv", () => {
  it("usa window.__PROVAZ_ENV__ quando presente", () => {
    vi.stubGlobal("window", {
      __PROVAZ_ENV__: {
        supabaseUrl: "https://exemplo.supabase.co",
        publishableKey: "sb_publishable_123",
      },
    });
    expect(getPublicSupabaseEnv()).toEqual({
      supabaseUrl: "https://exemplo.supabase.co",
      publishableKey: "sb_publishable_123",
    });
  });

  it("ignora window.__PROVAZ_ENV__ incompleto e cai para process.env", () => {
    vi.stubGlobal("window", { __PROVAZ_ENV__: { supabaseUrl: "https://x.supabase.co" } });
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_PUBLISHABLE_KEY;
    expect(getPublicSupabaseEnv()).toBeNull();
  });

  it("lê process.env quando não há injeção no window", () => {
    vi.stubGlobal("window", {});
    process.env.SUPABASE_URL = "https://proc.supabase.co";
    process.env.SUPABASE_PUBLISHABLE_KEY = "sb_publishable_proc";
    expect(getPublicSupabaseEnv()).toEqual({
      supabaseUrl: "https://proc.supabase.co",
      publishableKey: "sb_publishable_proc",
    });
  });

  it("devolve null quando não há nada em lugar nenhum", () => {
    vi.stubGlobal("window", {});
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_PUBLISHABLE_KEY;
    expect(getPublicSupabaseEnv()).toBeNull();
  });
});

describe("getServerPublicSupabaseEnv", () => {
  it("devolve null no navegador (window definido)", () => {
    vi.stubGlobal("window", {});
    process.env.SUPABASE_URL = "https://proc.supabase.co";
    process.env.SUPABASE_PUBLISHABLE_KEY = "sb_publishable_proc";
    expect(getServerPublicSupabaseEnv()).toBeNull();
  });
});
