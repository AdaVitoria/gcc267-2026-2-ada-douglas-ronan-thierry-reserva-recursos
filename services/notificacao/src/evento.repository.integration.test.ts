import { randomUUID } from "node:crypto";

import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
} from "vitest";

import type { EventoNotificacao } from "./evento";

const urlTeste = process.env.TEST_DATABASE_URL;

// Identificador de reserva reservado aos testes, para não colidir com dados reais.
const RESERVA_TESTE = 2147480001;

describe.skipIf(!urlTeste)("Consumidor idempotente (PostgreSQL)", () => {
  let pool: typeof import("./database").pool;
  let processarEventoNotificacao: typeof import("./evento.repository").processarEventoNotificacao;

  function criarEvento(): EventoNotificacao {
    return {
      id: randomUUID(),
      tipo: "NOTIFICACAO_SOLICITADA",
      payload: {
        reservaId: RESERVA_TESTE,
        tipo: "APROVACAO",
        mensagem: "Reserva de teste aprovada.",
      },
    };
  }

  async function contarNotificacoes(eventoId: string) {
    const resultado = await pool.query<{ total: string }>(
      "SELECT COUNT(*) AS total FROM notificacoes WHERE evento_id = $1",
      [eventoId]
    );

    return Number(resultado.rows[0].total);
  }

  beforeAll(async () => {
    if (
      !urlTeste ||
      new URL(urlTeste).pathname !== "/notificacao_test"
    ) {
      throw new Error("Banco de testes inválido.");
    }

    process.env.DATABASE_URL = urlTeste;

    pool = (await import("./database")).pool;

    processarEventoNotificacao = (
      await import("./evento.repository")
    ).processarEventoNotificacao;

    await pool.query(
      "DELETE FROM notificacoes WHERE reserva_id = $1",
      [RESERVA_TESTE]
    );
  });

  afterAll(async () => {
    if (!pool) return;

    await pool.query(
      "DELETE FROM notificacoes WHERE reserva_id = $1",
      [RESERVA_TESTE]
    );

    await pool.end();
  });

  it("registra a notificação na primeira entrega do evento", async () => {
    const evento = criarEvento();

    const registrado = await processarEventoNotificacao(evento);

    expect(registrado).toBe(true);
    expect(await contarNotificacoes(evento.id)).toBe(1);
  });

  it("ignora a reentrega do mesmo evento sem duplicar a notificação", async () => {
    const evento = criarEvento();

    const primeira = await processarEventoNotificacao(evento);
    const segunda = await processarEventoNotificacao(evento);
    const terceira = await processarEventoNotificacao(evento);

    expect(primeira).toBe(true);
    expect(segunda).toBe(false);
    expect(terceira).toBe(false);
    expect(await contarNotificacoes(evento.id)).toBe(1);
  });

  it("mantém a idempotência com entregas simultâneas do mesmo evento", async () => {
    const evento = criarEvento();

    const resultados = await Promise.all(
      Array.from({ length: 5 }, () =>
        processarEventoNotificacao(evento)
      )
    );

    expect(resultados.filter(Boolean)).toHaveLength(1);
    expect(await contarNotificacoes(evento.id)).toBe(1);
  });

  it("registra eventos diferentes da mesma reserva", async () => {
    const primeiro = criarEvento();
    const segundo = criarEvento();

    expect(await processarEventoNotificacao(primeiro)).toBe(true);
    expect(await processarEventoNotificacao(segundo)).toBe(true);

    expect(await contarNotificacoes(primeiro.id)).toBe(1);
    expect(await contarNotificacoes(segundo.id)).toBe(1);
  });
});
