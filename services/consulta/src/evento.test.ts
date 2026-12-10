import { describe, it, expect } from "vitest";

import { eventoValido } from "./evento";

const solicitada = {
  id: "3f2b8c1e-5d4a-4b6f-9a7e-1c2d3e4f5a6b",
  tipo: "RESERVA_SOLICITADA",
  payload: {
    reservaId: 1,
    recurso: { id: 2, nome: "Auditório", tipo: "Espaço", setor: "DCC" },
    solicitante: "Ana",
    finalidade: "Aula",
    inicio: "2099-01-01T10:00:00.000Z",
    fim: "2099-01-01T12:00:00.000Z",
    status: "PENDENTE",
    ocorridoEm: "2098-12-01T10:00:00.000Z",
  },
};

const alterado = {
  id: "8a1c2b3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d",
  tipo: "RESERVA_STATUS_ALTERADO",
  payload: {
    reservaId: 1,
    recursoId: 2,
    status: "CONFIRMADA",
    statusAnterior: "PENDENTE",
    motivo: null,
    ocorridoEm: "2098-12-02T10:00:00.000Z",
  },
};

describe("Validação dos eventos do read model", () => {
  it("aceita os dois tipos de evento bem formados", () => {
    expect(eventoValido(solicitada)).toBe(true);
    expect(eventoValido(alterado)).toBe(true);
  });

  it("aceita recurso só com o identificador", () => {
    expect(
      eventoValido({
        ...solicitada,
        payload: { ...solicitada.payload, recurso: { id: 2 } },
      })
    ).toBe(true);
  });

  it("rejeita tipo de evento que não alimenta o read model", () => {
    expect(
      eventoValido({ ...alterado, tipo: "NOTIFICACAO_SOLICITADA" })
    ).toBe(false);
  });

  it("rejeita status desconhecido", () => {
    expect(
      eventoValido({
        ...alterado,
        payload: { ...alterado.payload, status: "APAGADA" },
      })
    ).toBe(false);
  });

  it("rejeita datas inválidas", () => {
    expect(
      eventoValido({
        ...solicitada,
        payload: { ...solicitada.payload, inicio: "amanhã" },
      })
    ).toBe(false);
  });

  it("rejeita identificador que não é UUID", () => {
    expect(eventoValido({ ...solicitada, id: "1" })).toBe(false);
  });
});
