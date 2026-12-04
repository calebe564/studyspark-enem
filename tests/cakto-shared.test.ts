/**
 * Helpers compartilhados da Cakto (src/lib/cakto-shared.ts): resolução de
 * plano, fim de período, token de callback e valor pago.
 */
import { describe, it, expect } from "vitest";
import {
  resolvePlanSlug,
  computePeriodEnd,
  caktoSubscriptionStatusForEvent,
  newCallbackToken,
  isValidCallbackToken,
  extractAmountCents,
  extractEmail,
  extractCallbackToken,
} from "@/lib/cakto-shared";

describe("resolvePlanSlug", () => {
  it("resolve slugs exatos", () => {
    expect(resolvePlanSlug({ product_id: "premium_annual" })).toBe("premium_annual");
    expect(resolvePlanSlug({ plan: "Elite_Monthly" })).toBe("elite_monthly");
    expect(resolvePlanSlug({ product: { slug: "pro_yearly" } })).toBe("pro_yearly");
  });
  it("infere tier + ciclo por substring", () => {
    expect(resolvePlanSlug({ product_id: "Plano Elite Anual" })).toBe("elite_annual");
    expect(resolvePlanSlug({ product: { name: "Premium Mensal" } })).toBe("premium_monthly");
  });
  it("devolve a referência crua quando não reconhece", () => {
    expect(resolvePlanSlug({ product_id: "xyz-123" })).toBe("xyz-123");
    expect(resolvePlanSlug({})).toBeUndefined();
  });
});

describe("computePeriodEnd", () => {
  it("usa a próxima cobrança informada", () => {
    expect(
      computePeriodEnd({ subscription: { next_payment_date: "2027-01-15T00:00:00Z" } }, "premium_monthly"),
    ).toBe("2027-01-15T00:00:00.000Z");
  });
  it("deriva +1 ano para anual e +1 mês para mensal", () => {
    expect(computePeriodEnd({ paid_at: "2026-12-04T10:00:00Z" }, "elite_annual")).toBe(
      "2027-12-04T10:00:00.000Z",
    );
    expect(computePeriodEnd({ paid_at: "2026-12-04T10:00:00Z" }, "premium_monthly")).toBe(
      "2027-01-04T10:00:00.000Z",
    );
  });
});

describe("caktoSubscriptionStatusForEvent", () => {
  it("mapeia concessão, cancelamento e atraso", () => {
    expect(caktoSubscriptionStatusForEvent("purchase_approved")).toBe("active");
    expect(caktoSubscriptionStatusForEvent("subscription_renewed")).toBe("active");
    expect(caktoSubscriptionStatusForEvent("refund")).toBe("canceled");
    expect(caktoSubscriptionStatusForEvent("chargeback")).toBe("canceled");
    expect(caktoSubscriptionStatusForEvent("purchase_refused")).toBe("past_due");
    expect(caktoSubscriptionStatusForEvent("something_else")).toBeNull();
  });
});

describe("callback token", () => {
  it("gera token válido no charset da Cakto e sem dado pessoal", () => {
    const token = newCallbackToken();
    expect(isValidCallbackToken(token)).toBe(true);
    expect(token).not.toContain("@");
    expect(isValidCallbackToken("cb_abc-123.45~x")).toBe(true);
    expect(isValidCallbackToken("email@exemplo.com")).toBe(false);
    expect(isValidCallbackToken("com espaços")).toBe(false);
    expect(isValidCallbackToken("")).toBe(false);
  });
  it("extrai callback e e-mail do payload", () => {
    expect(extractCallbackToken({ callback: "cb_abc" })).toBe("cb_abc");
    expect(extractEmail({ customer: { email: "a@b.com" } })).toBe("a@b.com");
    expect(extractEmail({ buyer_email: "c@d.com" })).toBe("c@d.com");
  });
});

describe("extractAmountCents", () => {
  it("prefere campos em centavos e converte reais", () => {
    expect(extractAmountCents({ amount_cents: 3990 })).toBe(3990);
    expect(extractAmountCents({ amount: 39.9 })).toBe(3990);
    expect(extractAmountCents({ product: { price_cents: 29700 } })).toBe(29700);
    expect(extractAmountCents({})).toBeUndefined();
  });
});
