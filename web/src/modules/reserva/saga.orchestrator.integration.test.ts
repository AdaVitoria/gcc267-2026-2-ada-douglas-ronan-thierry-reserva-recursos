
import {
  describe,
  it,
  expect,
  beforeAll,
  beforeEach,
  afterAll,
  vi,
} from "vitest";

vi.mock("../catalogo/catalogo.client", () => ({
  criarBloqueioNoServico: vi.fn(),
  liberarBloqueioNoServico: vi.fn(),
}));

const urlTeste = process.env.TEST_DATABASE_URL;

describe.skipIf(!urlTeste)("Integracao da SAGA", () => {
  let pool: typeof import("../../infra/database").pool;
  let sagaPool: typeof import("../../infra/database").sagaPool;
  let repositorio: typeof import("./reserva.repository");
  let sagaRepositorio: typeof import("./saga.repository");
  let orquestrador: typeof import("./saga.orchestrator");
  let catalogo: typeof import("../catalogo/catalogo.client");

  let recursoId: number;

  const dados = {
    solicitante: "Usuario Teste SAGA",
    finalidade: "Teste automatizado da SAGA",
    inicio: "2099-12-20T14:00:00.000Z",
    fim: "2099-12-20T16:00:00.000Z",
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
    sagaPool = database.sagaPool;

    const verificacao = await pool.query(
      "SELECT current_database() AS banco"
    );

    if (verificacao.rows[0].banco !== "reservamais_test") {
      throw new Error("Conexao com banco incorreto.");
    }

    repositorio = await import("./reserva.repository");
    sagaRepositorio = await import("./saga.repository");
    orquestrador = await import("./saga.orchestrator");
    catalogo = await import("../catalogo/catalogo.client");

    const resultado = await pool.query(`
      INSERT INTO recursos (
        nome, tipo, setor, capacidade, disponivel
      )
      VALUES (
        'Laboratorio Teste SAGA',
        'Espaco',
        'Setor de Teste',
        '20 pessoas',
        true
      )
      RETURNING id
    `);

    recursoId = resultado.rows[0].id;
  });

  beforeEach(() => {
    vi.resetAllMocks();

    vi.mocked(
      catalogo.criarBloqueioNoServico
    ).mockImplementation(async (bloqueio) => ({
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      ...bloqueio,
      status: "ATIVO",
    }));

    vi.mocked(
      catalogo.liberarBloqueioNoServico
    ).mockResolvedValue(undefined);
  });

  afterAll(async () => {
    if (!pool) return;

    try {
      if (recursoId) {
        await pool.query(
          `DELETE FROM sagas_reserva
           WHERE reserva_id IN (
             SELECT id FROM reservas
             WHERE recurso_id = $1
           )`,
          [recursoId]
        );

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
      await Promise.all([
        pool.end(),
        sagaPool.end(),
      ]);
    }
  });

  it("aprova uma reserva e conclui a SAGA", async () => {
    const reserva = await repositorio.criarReservaNoBanco({
      ...dados,
      recursoId,
    });

    const aprovada =
      await orquestrador.aprovarReservaComSaga(reserva.id);

    expect(aprovada.status).toBe("CONFIRMADA");

    const saga = await sagaRepositorio.buscarSagaPorReserva(
      Number(reserva.id)
    );

    expect(saga?.status).toBe("CONCLUIDA");
    expect(saga?.finalizadaEm).not.toBeNull();

    expect(
      catalogo.criarBloqueioNoServico
    ).toHaveBeenCalledWith({
      sagaId: saga?.id,
      reservaId: Number(reserva.id),
      recursoId,
      inicio: reserva.inicio,
      fim: reserva.fim,
    });

    const eventos = await pool.query(
      `SELECT id FROM outbox_eventos
       WHERE agregado_id = $1
         AND payload->>'tipo' = 'APROVACAO'`,
      [reserva.id]
    );

    expect(eventos.rows.length).toBe(1);

    await orquestrador.encerrarReservaComSaga(
      reserva.id,
      "CANCELADA"
    );
  });

  it("compensa uma falha depois do bloqueio do recurso", async () => {
    const primeira = await repositorio.criarReservaNoBanco({
      ...dados,
      recursoId,
    });

    await repositorio.atualizarStatusReservaNoBanco(
      primeira.id,
      "CONFIRMADA"
    );

    const segunda = await repositorio.criarReservaNoBanco({
      ...dados,
      recursoId,
    });

    await expect(
      orquestrador.aprovarReservaComSaga(segunda.id)
    ).rejects.toThrow("Já existe uma reserva confirmada");

    const resultado = await pool.query(
      `SELECT id, status
       FROM sagas_reserva
       WHERE reserva_id = $1`,
      [segunda.id]
    );

    expect(resultado.rows.length).toBe(1);

    const saga = resultado.rows[0];

    expect(saga.status).toBe("COMPENSADA");

    expect(
      catalogo.criarBloqueioNoServico
    ).toHaveBeenCalledTimes(1);

    expect(
      catalogo.liberarBloqueioNoServico
    ).toHaveBeenCalledWith(saga.id);

    const reserva =
      await repositorio.buscarReservaDoBancoPorId(segunda.id);

    expect(reserva?.status).toBe("PENDENTE");

    const eventos = await pool.query(
      `SELECT id FROM outbox_eventos
       WHERE agregado_id = $1
         AND payload->>'tipo' = 'APROVACAO'`,
      [segunda.id]
    );

    expect(eventos.rows.length).toBe(0);

    await repositorio.atualizarStatusReservaNoBanco(
      primeira.id,
      "CANCELADA"
    );
  });

  it("recupera uma compensacao apos falha no Catalogo", async () => {
    const reserva = await repositorio.criarReservaNoBanco({
      ...dados,
      recursoId,
    });

    await orquestrador.aprovarReservaComSaga(reserva.id);

    const saga = await sagaRepositorio.buscarSagaPorReserva(
      Number(reserva.id)
    );

    expect(saga?.status).toBe("CONCLUIDA");

    vi.mocked(
      catalogo.liberarBloqueioNoServico
    ).mockRejectedValueOnce(
      new Error("Catalogo indisponivel")
    );

    const cancelada =
      await orquestrador.encerrarReservaComSaga(
        reserva.id,
        "CANCELADA"
      );

    expect(cancelada.status).toBe("CANCELADA");

    const falha = await sagaRepositorio.buscarSagaPorId(
      saga!.id
    );

    expect(falha?.status).toBe("FALHA_COMPENSACAO");
    expect(falha?.ultimoErro).toContain(
      "Catalogo indisponivel"
    );

    await orquestrador.recuperarSagasPendentes();

    const recuperada =
      await sagaRepositorio.buscarSagaPorId(saga!.id);

    expect(recuperada?.status).toBe("COMPENSADA");
    expect(recuperada?.finalizadaEm).not.toBeNull();

    expect(
      catalogo.liberarBloqueioNoServico
    ).toHaveBeenCalledTimes(2);

    const estadoFinal =
      await repositorio.buscarReservaDoBancoPorId(reserva.id);

    expect(estadoFinal?.status).toBe("CANCELADA");
  });

  /** Cria uma reserva pendente em um dia exclusivo do teste. */
  async function criarPendenteNoDia(dia: number) {
    return repositorio.criarReservaNoBanco({
      ...dados,
      recursoId,
      inicio: `2099-11-${String(dia).padStart(2, "0")}T10:00:00.000Z`,
      fim: `2099-11-${String(dia).padStart(2, "0")}T12:00:00.000Z`,
    });
  }

  it("compensa e mantém a reserva pendente quando o Catálogo não responde", async () => {
    const reserva = await criarPendenteNoDia(1);

    vi.mocked(
      catalogo.criarBloqueioNoServico
    ).mockRejectedValueOnce(new Error("Catálogo inacessível"));

    await expect(
      orquestrador.aprovarReservaComSaga(reserva.id)
    ).rejects.toThrow("Catálogo inacessível");

    const saga = await pool.query(
      "SELECT id, status FROM sagas_reserva WHERE reserva_id = $1",
      [reserva.id]
    );

    // O resultado do bloqueio é desconhecido: a compensação libera.
    expect(saga.rows[0].status).toBe("COMPENSADA");
    expect(
      catalogo.liberarBloqueioNoServico
    ).toHaveBeenCalledWith(saga.rows[0].id);

    const atual =
      await repositorio.buscarReservaDoBancoPorId(reserva.id);

    expect(atual?.status).toBe("PENDENTE");

    // Depois da compensação, a reserva pode ser aprovada de novo.
    const aprovada =
      await orquestrador.aprovarReservaComSaga(reserva.id);

    expect(aprovada.status).toBe("CONFIRMADA");

    await orquestrador.encerrarReservaComSaga(reserva.id, "CANCELADA");
  });

  it("registra a falha da compensação e a conclui na recuperação automática", async () => {
    const reserva = await criarPendenteNoDia(2);

    vi.mocked(
      catalogo.criarBloqueioNoServico
    ).mockRejectedValueOnce(new Error("Catálogo inacessível"));

    vi.mocked(
      catalogo.liberarBloqueioNoServico
    ).mockRejectedValueOnce(new Error("Catálogo ainda fora"));

    await expect(
      orquestrador.aprovarReservaComSaga(reserva.id)
    ).rejects.toThrow();

    const falha = await sagaRepositorio.buscarSagaPorReserva(
      Number(reserva.id)
    );

    expect(falha?.status).toBe("FALHA_COMPENSACAO");

    // O Catálogo volta: a recuperação automática conclui a compensação.
    await orquestrador.recuperarSagasPendentes();

    const recuperada = await sagaRepositorio.buscarSagaPorId(
      falha!.id
    );

    expect(recuperada?.status).toBe("COMPENSADA");

    const atual =
      await repositorio.buscarReservaDoBancoPorId(reserva.id);

    expect(atual?.status).toBe("PENDENTE");
  });

  it("recusar uma reserva sem SAGA não chama o Catálogo", async () => {
    const reserva = await criarPendenteNoDia(3);

    const recusada = await orquestrador.encerrarReservaComSaga(
      reserva.id,
      "RECUSADA"
    );

    expect(recusada.status).toBe("RECUSADA");
    expect(
      catalogo.liberarBloqueioNoServico
    ).not.toHaveBeenCalled();
  });

  it("guarda na SAGA o correlation-id da requisição", async () => {
    const { executarComCorrelacao } = await import(
      "../../infra/correlacao"
    );

    const reserva = await criarPendenteNoDia(4);

    await executarComCorrelacao("corr-teste-saga", () =>
      orquestrador.aprovarReservaComSaga(reserva.id)
    );

    const saga = await sagaRepositorio.buscarSagaPorReserva(
      Number(reserva.id)
    );

    expect(saga?.correlationId).toBe("corr-teste-saga");

    await orquestrador.encerrarReservaComSaga(reserva.id, "CANCELADA");
  });
});
