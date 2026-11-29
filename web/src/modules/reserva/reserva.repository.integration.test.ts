import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
} from "vitest";

const urlTeste = process.env.TEST_DATABASE_URL;

describe.skipIf(!urlTeste)("Integração com PostgreSQL", () => {
  let pool: typeof import("../../infra/database").pool;
  let repositorio: typeof import("./reserva.repository");

  let recursoId: number;
  let reservaId: string;
  let segundaReservaId: string;

  const dados = {
    solicitante: "Usuario Teste",
    finalidade: "Teste de integracao",
    inicio: "2099-12-01T14:00:00.000Z",
    fim: "2099-12-01T16:00:00.000Z",
  };

  beforeAll(async () => {
    if (
      !urlTeste ||
      new URL(urlTeste).pathname !== "/reservamais_test"
    ) {
      throw new Error("Banco de testes invalido.");
    }

    process.env.DATABASE_URL = urlTeste;

    const database = await import("../../infra/database");
    pool = database.pool;

    const verificacao = await pool.query(
      "SELECT current_database() AS banco"
    );

    if (verificacao.rows[0].banco !== "reservamais_test") {
      throw new Error("Conexao com banco incorreto.");
    }

    repositorio = await import("./reserva.repository");

    const resultado = await pool.query(`
      INSERT INTO recursos (
        nome, tipo, setor, capacidade, disponivel
      )
      VALUES (
        'Laboratorio de Teste',
        'Espaco',
        'Setor de Teste',
        '20 pessoas',
        true
      )
      RETURNING id
    `);

    recursoId = resultado.rows[0].id;
  });

  afterAll(async () => {
    if (!pool) return;

    try {
      if (recursoId) {
        await pool.query(
          `DELETE FROM outbox_eventos
           WHERE agregado_id IN (
             SELECT id FROM reservas
             WHERE recurso_id = $1
           )`,
          [recursoId]
        );

        await pool.query(
          `DELETE FROM notificacoes
           WHERE reserva_id IN (
             SELECT id FROM reservas
             WHERE recurso_id = $1
           )`,
          [recursoId]
        );

        await pool.query(
          "DELETE FROM reservas WHERE recurso_id = $1",
          [recursoId]
        );

        await pool.query(
          "DELETE FROM recursos WHERE id = $1",
          [recursoId]
        );
      }
    } finally {
      await pool.end();
    }
  });

  it("cria uma reserva pendente", async () => {
    const reserva = await repositorio.criarReservaNoBanco({
      ...dados,
      recursoId,
    });

    reservaId = reserva.id;

    expect(reserva.id).toBeDefined();
    expect(reserva.status).toBe("PENDENTE");
    expect(reserva.recursoId).toBe(recursoId);
  });

  it("registra um evento de solicitacao no Outbox", async () => {
    const resultado = await pool.query(
      `SELECT *
       FROM outbox_eventos
       WHERE agregado_id = $1
         AND tipo = 'NOTIFICACAO_SOLICITADA'
         AND payload->>'tipo' = 'SOLICITACAO'`,
      [reservaId]
    );

    expect(resultado.rows.length).toBe(1);

    const evento = resultado.rows[0];

    expect(evento.id).toBeDefined();
    expect(evento.publicado_em).toBeNull();
    expect(evento.tentativas).toBe(0);
    expect(evento.payload.reservaId).toBe(Number(reservaId));
    expect(evento.payload.tipo).toBe("SOLICITACAO");
    expect(evento.payload.mensagem).toContain(
      dados.solicitante
    );
  });

  it("nao grava notificacoes diretamente no banco antigo", async () => {
    const resultado = await pool.query(
      `SELECT *
       FROM notificacoes
       WHERE reserva_id = $1`,
      [reservaId]
    );

    expect(resultado.rows.length).toBe(0);
  });

  it("busca uma reserva pelo ID", async () => {
    const reserva =
      await repositorio.buscarReservaDoBancoPorId(reservaId);

    expect(reserva?.id).toBe(reservaId);
  });

  it("aprova uma reserva pendente", async () => {
    const reserva =
      await repositorio.atualizarStatusReservaNoBanco(
        reservaId,
        "CONFIRMADA"
      );

    expect(reserva.status).toBe("CONFIRMADA");
  });

  it("registra um evento de aprovacao no Outbox", async () => {
    const resultado = await pool.query(
      `SELECT *
       FROM outbox_eventos
       WHERE agregado_id = $1
         AND tipo = 'NOTIFICACAO_SOLICITADA'
         AND payload->>'tipo' = 'APROVACAO'`,
      [reservaId]
    );

    expect(resultado.rows.length).toBe(1);
    expect(resultado.rows[0].publicado_em).toBeNull();
  });

  it("impede a aprovacao de reservas conflitantes", async () => {
    const segunda =
      await repositorio.criarReservaNoBanco({
        ...dados,
        recursoId,
      });

    segundaReservaId = segunda.id;

    await expect(
      repositorio.atualizarStatusReservaNoBanco(
        segundaReservaId,
        "CONFIRMADA"
      )
    ).rejects.toThrow("Já existe uma reserva confirmada");

    const reserva =
      await repositorio.buscarReservaDoBancoPorId(
        segundaReservaId
      );

    expect(reserva?.status).toBe("PENDENTE");
  });

  it("nao registra evento de aprovacao em caso de conflito", async () => {
    const resultado = await pool.query(
      `SELECT *
       FROM outbox_eventos
       WHERE agregado_id = $1
         AND payload->>'tipo' = 'APROVACAO'`,
      [segundaReservaId]
    );

    expect(resultado.rows.length).toBe(0);
  });

  it("cancela uma reserva confirmada", async () => {
    const reserva =
      await repositorio.atualizarStatusReservaNoBanco(
        reservaId,
        "CANCELADA"
      );

    expect(reserva.status).toBe("CANCELADA");

    const resultado = await pool.query(
      `SELECT *
       FROM outbox_eventos
       WHERE agregado_id = $1
         AND payload->>'tipo' = 'CANCELAMENTO'`,
      [reservaId]
    );

    expect(resultado.rows.length).toBe(1);
  });

  it("permite aprovar apos liberar o horario", async () => {
    const reserva =
      await repositorio.atualizarStatusReservaNoBanco(
        segundaReservaId,
        "CONFIRMADA"
      );

    expect(reserva.status).toBe("CONFIRMADA");
  });

  it("recusa uma reserva pendente", async () => {
    const nova = await repositorio.criarReservaNoBanco({
      ...dados,
      recursoId,
    });

    const reserva =
      await repositorio.atualizarStatusReservaNoBanco(
        nova.id,
        "RECUSADA"
      );

    expect(reserva.status).toBe("RECUSADA");

    const resultado = await pool.query(
      `SELECT *
       FROM outbox_eventos
       WHERE agregado_id = $1
         AND payload->>'tipo' = 'REJEICAO'`,
      [nova.id]
    );

    expect(resultado.rows.length).toBe(1);
  });

  it("lista as reservas cadastradas", async () => {
    const reservas =
      await repositorio.listarReservasDoBanco();

    expect(
      reservas.some((reserva) => reserva.id === reservaId)
    ).toBe(true);
  });
});
