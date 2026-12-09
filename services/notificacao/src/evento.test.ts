import { describe, it, expect } from "vitest";

import { eventoValido } from "./evento";

const eventoBase = {
  id: "3f2b8c1e-5d4a-4b6f-9a7e-1c2d3e4f5a6b",
  tipo: "NOTIFICACAO_SOLICITADA",
  payload: {
    reservaId: 10,
    tipo: "APROVACAO",
    mensagem: "Reserva aprovada.",
  },
};

describe("Validação de eventos recebidos do RabbitMQ", () => {
  it("aceita um evento bem formado", () => {
    expect(eventoValido(eventoBase)).toBe(true);
  });

  it("rejeita evento sem identificador UUID", () => {
    expect(
      eventoValido({ ...eventoBase, id: "123" })
    ).toBe(false);
  });

  it("rejeita tipo de evento desconhecido", () => {
    expect(
      eventoValido({ ...eventoBase, tipo: "OUTRO_EVENTO" })
    ).toBe(false);
  });

  it("rejeita tipo de notificação desconhecido", () => {
    expect(
      eventoValido({
        ...eventoBase,
        payload: { ...eventoBase.payload, tipo: "SPAM" },
      })
    ).toBe(false);
  });

  it("rejeita reserva com identificador inválido", () => {
    expect(
      eventoValido({
        ...eventoBase,
        payload: { ...eventoBase.payload, reservaId: 0 },
      })
    ).toBe(false);
  });

  it("rejeita mensagem vazia", () => {
    expect(
      eventoValido({
        ...eventoBase,
        payload: { ...eventoBase.payload, mensagem: "   " },
      })
    ).toBe(false);
  });

  it("rejeita valores que não são objetos", () => {
    expect(eventoValido(null)).toBe(false);
    expect(eventoValido("texto")).toBe(false);
  });
});
