import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
  vi,
} from "vitest";

import {
  validarSolicitacao,
  existeConflito,
} from "./reserva.service";

import type { NovaReserva, Reserva } from "./reserva";

const solicitacao: NovaReserva = {
  recursoId: 1,
  solicitante: "Aluno Teste",
  finalidade: "Aula prática",
  inicio: "2030-06-10T14:00:00",
  fim: "2030-06-10T16:00:00",
};

const reservaConfirmada: Reserva = {
  ...solicitacao,
  id: "1",
  status: "CONFIRMADA",
  criadaEm: "2030-06-01T10:00:00",
};

describe("Validação de solicitações", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2030-06-01T10:00:00"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("aceita uma solicitação válida", () => {
    expect(() =>
      validarSolicitacao(solicitacao)
    ).not.toThrow();
  });

  it("rejeita solicitante vazio", () => {
    expect(() =>
      validarSolicitacao({
        ...solicitacao,
        solicitante: "",
      })
    ).toThrow("Informe o solicitante.");
  });

  it("rejeita finalidade vazia", () => {
    expect(() =>
      validarSolicitacao({
        ...solicitacao,
        finalidade: "",
      })
    ).toThrow("Informe a finalidade da reserva.");
  });

  it("rejeita período não informado", () => {
    expect(() =>
      validarSolicitacao({
        ...solicitacao,
        inicio: "",
      })
    ).toThrow("Informe o período da reserva.");
  });

  it("rejeita datas inválidas", () => {
    expect(() =>
      validarSolicitacao({
        ...solicitacao,
        inicio: "data inválida",
      })
    ).toThrow("Informe datas e horários válidos.");
  });

  it("rejeita horários com minutos", () => {
    expect(() =>
      validarSolicitacao({
        ...solicitacao,
        inicio: "2030-06-10T14:30:00",
      })
    ).toThrow(
      "Selecione horários inteiros, sem minutos ou segundos."
    );
  });

  it("rejeita horário final anterior ao inicial", () => {
    expect(() =>
      validarSolicitacao({
        ...solicitacao,
        fim: "2030-06-10T13:00:00",
      })
    ).toThrow(
      "O horário final deve ser posterior ao inicial."
    );
  });

  it("rejeita reservas no passado", () => {
    expect(() =>
      validarSolicitacao({
        ...solicitacao,
        inicio: "2030-05-10T14:00:00",
        fim: "2030-05-10T16:00:00",
      })
    ).toThrow(
      "Não é possível reservar um período no passado."
    );
  });
});

describe("Conflitos de reservas", () => {
  it("detecta conflito com reserva confirmada", () => {
    expect(
      existeConflito(solicitacao, [reservaConfirmada])
    ).toBe(true);
  });

  it("permite reservas de recursos diferentes", () => {
    expect(
      existeConflito(
        { ...solicitacao, recursoId: 2 },
        [reservaConfirmada]
      )
    ).toBe(false);
  });

  it("permite horários consecutivos", () => {
    expect(
      existeConflito(
        {
          ...solicitacao,
          inicio: "2030-06-10T16:00:00",
          fim: "2030-06-10T18:00:00",
        },
        [reservaConfirmada]
      )
    ).toBe(false);
  });

  it("ignora reservas pendentes", () => {
    expect(
      existeConflito(solicitacao, [
        { ...reservaConfirmada, status: "PENDENTE" },
      ])
    ).toBe(false);
  });

  it("ignora reservas canceladas", () => {
    expect(
      existeConflito(solicitacao, [
        { ...reservaConfirmada, status: "CANCELADA" },
      ])
    ).toBe(false);
  });

  it("ignora reservas recusadas", () => {
    expect(
      existeConflito(solicitacao, [
        { ...reservaConfirmada, status: "RECUSADA" },
      ])
    ).toBe(false);
  });

  it("permite reservas quando não existem conflitos", () => {
    expect(
      existeConflito(solicitacao, [])
    ).toBe(false);
  });
});