import { randomUUID } from "node:crypto";

import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
} from "vitest";

import type {
  ReservaSolicitada,
  StatusAlterado,
  StatusReserva,
} from "./evento";

const urlTeste = process.env.TEST_DATABASE_URL;

// Reservas fictícias reservadas aos testes.
const BASE = 2147480300;

function solicitada(
  reservaId: number,
  setor: string,
  ocorridoEm: string
): ReservaSolicitada {
  return {
    id: randomUUID(),
    tipo: "RESERVA_SOLICITADA",
    payload: {
      reservaId,
      recurso: { id: 7, nome: "Laboratório de Testes", tipo: "Laboratório", setor },
      solicitante: "Ana",
      finalidade: "Aula prática",
      inicio: "2099-03-01T10:00:00.000Z",
      fim: "2099-03-01T12:00:00.000Z",
      status: "PENDENTE",
      ocorridoEm,
    },
  };
}

function alterado(
  reservaId: number,
  status: StatusReserva,
  ocorridoEm: string,
  motivo: string | null = null
): StatusAlterado {
  return {
    id: randomUUID(),
    tipo: "RESERVA_STATUS_ALTERADO",
    payload: {
      reservaId,
      recursoId: 7,
      status,
      statusAnterior: "PENDENTE",
      motivo,
      ocorridoEm,
    },
  };
}

describe.skipIf(!urlTeste)("Projeção do read model (PostgreSQL)", () => {
  let pool: typeof import("./database").pool;
  let aplicarEvento: typeof import("./projecao.repository").aplicarEvento;
  let consulta: typeof import("./consulta.repository");

  async function visao(reservaId: number) {
    const resultado = await pool.query(
      `SELECT status, motivo, recurso_nome, recurso_setor, total_eventos
       FROM visao_reservas WHERE reserva_id = $1`,
      [reservaId]
    );

    return resultado.rows[0];
  }

  beforeAll(async () => {
    if (
      !urlTeste ||
      new URL(urlTeste).pathname !== "/consulta_test"
    ) {
      throw new Error("Banco de testes inválido.");
    }

    process.env.DATABASE_URL = urlTeste;

    pool = (await import("./database")).pool;
    aplicarEvento = (await import("./projecao.repository")).aplicarEvento;
    consulta = await import("./consulta.repository");

    // O painel soma todo o banco: começa vazio.
    await pool.query("TRUNCATE visao_reservas, eventos_processados");
  });

  afterAll(async () => {
    if (!pool) return;

    try {
      await pool.query("TRUNCATE visao_reservas, eventos_processados");
    } finally {
      await pool.end();
    }
  });

  it("projeta a solicitação com os dados do recurso", async () => {
    expect(
      await aplicarEvento(solicitada(BASE + 1, "DCC", "2099-01-01T10:00:00Z"))
    ).toBe(true);

    expect(await visao(BASE + 1)).toMatchObject({
      status: "PENDENTE",
      recurso_nome: "Laboratório de Testes",
      recurso_setor: "DCC",
    });
  });

  it("atualiza o status com o evento de mudança", async () => {
    await aplicarEvento(
      alterado(BASE + 1, "CONFIRMADA", "2099-01-01T11:00:00Z")
    );

    expect((await visao(BASE + 1)).status).toBe("CONFIRMADA");
  });

  it("ignora a reentrega do mesmo evento (idempotência)", async () => {
    const evento = alterado(BASE + 1, "CANCELADA", "2099-01-01T12:00:00Z");

    expect(await aplicarEvento(evento)).toBe(true);
    expect(await aplicarEvento(evento)).toBe(false);

    const linha = await visao(BASE + 1);
    expect(linha.status).toBe("CANCELADA");
    expect(linha.total_eventos).toBe(3);
  });

  it("não deixa um evento atrasado desfazer um status mais novo", async () => {
    // A mudança de status chega antes da solicitação.
    await aplicarEvento(
      alterado(BASE + 2, "RECUSADA", "2099-01-02T11:00:00Z", "Conflito")
    );
    await aplicarEvento(
      solicitada(BASE + 2, "Engenharia", "2099-01-02T10:00:00Z")
    );

    expect(await visao(BASE + 2)).toMatchObject({
      status: "RECUSADA",
      motivo: "Conflito",
      recurso_setor: "Engenharia",
    });
  });

  it("monta o painel a partir do read model", async () => {
    await aplicarEvento(solicitada(BASE + 3, "DCC", "2099-01-03T10:00:00Z"));
    await aplicarEvento(
      alterado(BASE + 3, "CONFIRMADA", "2099-01-03T11:00:00Z")
    );
    await aplicarEvento(solicitada(BASE + 4, "DCC", "2099-01-04T10:00:00Z"));

    const painel = await consulta.obterPainel();

    expect(painel.totais).toEqual({
      total: 4,
      pendentes: 1,
      confirmadas: 1,
      recusadas: 1,
      canceladas: 1,
    });

    expect(painel.porSetor).toContainEqual({
      setor: "DCC",
      total: 3,
      pendentes: 1,
      confirmadas: 1,
    });

    expect(painel.recursosMaisReservados).toEqual([
      { recursoId: 7, nome: "Laboratório de Testes", confirmadas: 1 },
    ]);

    expect(painel.eventosProcessados).toBe(8);
  });

  it("filtra a lista de reservas por status e setor", async () => {
    const pendentesDcc = await consulta.listarReservas({
      status: "PENDENTE",
      setor: "DCC",
    });

    expect(pendentesDcc.map((r) => r.reservaId)).toEqual([BASE + 4]);
  });
});
