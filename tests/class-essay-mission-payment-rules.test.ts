import { describe, expect, it } from "vitest";
import { parseMaxStudentsInput } from "@/lib/classes.functions";
import { assertEssaySubmissionRules } from "@/lib/teacher-essays.functions";
import { hasMissionBatchToday } from "@/lib/missions.functions";
import { caktoSubscriptionStatusForEvent } from "@/routes/api/public/payments/cakto-webhook";

async function expectResponse(
  fn: () => void,
  status: number,
  message: string,
) {
  let thrown: unknown;
  try {
    fn();
  } catch (error) {
    thrown = error;
  }
  expect(thrown).toBeInstanceOf(Response);
  expect((thrown as Response).status).toBe(status);
  expect(await (thrown as Response).text()).toBe(message);
}

describe("limite de alunos da turma", () => {
  it("usa null quando o campo está vazio", () => {
    expect(parseMaxStudentsInput("")).toBeNull();
    expect(parseMaxStudentsInput("   ")).toBeNull();
  });

  it("preserva um limite inteiro positivo", () => {
    expect(parseMaxStudentsInput("35")).toBe(35);
  });

  it.each(["0", "-2", "1.5", "10001", "abc"])(
    "rejeita o valor inválido %s",
    (value) => {
      expect(parseMaxStudentsInput(value)).toBeUndefined();
    },
  );
});

describe("regras de envio da redação", () => {
  const now = Date.parse("2026-12-01T12:00:00.000Z");
  const prompt = {
    min_words: 150,
    max_words: 400,
    due_at: "2026-12-02T12:00:00.000Z",
  };

  it("bloqueia envio depois do prazo", async () => {
    await expectResponse(
      () =>
        assertEssaySubmissionRules(
          { ...prompt, due_at: "2026-12-01T11:59:59.000Z" },
          200,
          null,
          now,
        ),
      400,
      "O prazo desta proposta já encerrou.",
    );
  });

  it("exige o mínimo de palavras da proposta", async () => {
    await expectResponse(
      () => assertEssaySubmissionRules(prompt, 149, null, now),
      400,
      "A redação deve ter pelo menos 150 palavras.",
    );
  });

  it("respeita o máximo de palavras da proposta", async () => {
    await expectResponse(
      () => assertEssaySubmissionRules(prompt, 401, null, now),
      400,
      "A redação deve ter no máximo 400 palavras.",
    );
  });

  it.each(["em_correcao", "corrigida", "devolvida"])(
    "bloqueia reenvio quando o status é %s",
    async (status) => {
      await expectResponse(
        () => assertEssaySubmissionRules(prompt, 200, status, now),
        409,
        "Esta redação já foi enviada para correção.",
      );
    },
  );

  it.each(["rascunho", "enviada"])("permite reenvio quando o status é %s", (status) => {
    expect(() => assertEssaySubmissionRules(prompt, 200, status, now)).not.toThrow();
  });
});

describe("limite diário de missões por evento", () => {
  it("reconhece um lote criado hoje mesmo quando todas foram concluídas", () => {
    const now = new Date("2026-12-01T18:00:00.000Z");
    expect(
      hasMissionBatchToday([{ created_at: "2026-12-01T08:00:00.000Z" }], now),
    ).toBe(true);
  });

  it("permite novo lote quando o anterior é de outro dia", () => {
    const now = new Date("2026-12-01T00:00:00.000Z");
    expect(
      hasMissionBatchToday([{ created_at: "2026-11-30T23:59:59.999Z" }], now),
    ).toBe(false);
  });
});

describe("status da assinatura nos eventos Cakto", () => {
  it.each(["refund", "chargeback", "subscription_canceled"])(
    "cancela a assinatura em %s",
    (event) => {
      expect(caktoSubscriptionStatusForEvent(event)).toBe("canceled");
    },
  );

  it.each(["subscription_delayed", "subscription_renewal_refused", "purchase_refused"])(
    "marca pagamento pendente em %s",
    (event) => {
      expect(caktoSubscriptionStatusForEvent(event)).toBe("past_due");
    },
  );

  it("mantém compras aprovadas ativas e eventos desconhecidos sem alteração", () => {
    expect(caktoSubscriptionStatusForEvent("purchase_approved")).toBe("active");
    expect(caktoSubscriptionStatusForEvent("unknown")).toBeNull();
  });
});
