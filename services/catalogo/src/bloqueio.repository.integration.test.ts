import { randomUUID } from "node:crypto";

import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
} from "vitest";

const urlTeste = process.env.TEST_DATABASE_URL;

// Reserva fictícia reservada aos testes.
const RESERVA = 2147480101;

describe.skipIf(!urlTeste)("Bloqueios de recursos (PostgreSQL)", () => {
  let pool: typeof import("./database").pool;
  let repositorio: typeof import("./bloqueio.repository");
  let recursoId: number;
  let recursoIndisponivelId: number;

  function bloqueio(
    sagaId: string,
    inicio: string,
    fim: string,
    recurso = recursoId
  ) {
    return {
      sagaId,
      reservaId: RESERVA,
      recursoId: recurso,
      inicio,
      fim,
    };
  }

  beforeAll(async () => {
    if (
      !urlTeste ||
      new URL(urlTeste).pathname !== "/catalogo_test"
    ) {
      throw new Error("Banco de testes inválido.");
    }

    process.env.DATABASE_URL = urlTeste;

    pool = (await import("./database")).pool;
    repositorio = await import("./bloqueio.repository");

    const recursos = await pool.query<{ id: number }>(`
      INSERT INTO recursos (nome, tipo, setor, capacidade, disponivel)
      VALUES
        ('Recurso de teste', 'Espaço', 'Teste', '10 pessoas', TRUE),
        ('Recurso indisponível', 'Espaço', 'Teste', '10 pessoas', FALSE)
      RETURNING id
    `);

    recursoId = recursos.rows[0].id;
    recursoIndisponivelId = recursos.rows[1].id;
  });

  afterAll(async () => {
    if (!pool) return;

    try {
      await pool.query(
        "DELETE FROM bloqueios WHERE recurso_id = ANY($1)",
        [[recursoId, recursoIndisponivelId]]
      );
      await pool.query(
        "DELETE FROM recursos WHERE id = ANY($1)",
        [[recursoId, recursoIndisponivelId]]
      );
    } finally {
      await pool.end();
    }
  });

  const sagaA = randomUUID();

  it("bloqueia o período de um recurso disponível", async () => {
    const criado = await repositorio.criarBloqueio(
      bloqueio(sagaA, "2099-01-10T10:00:00.000Z", "2099-01-10T12:00:00.000Z")
    );

    expect(criado).toMatchObject({ sagaId: sagaA, status: "ATIVO" });
  });

  it("repetir o bloqueio da mesma SAGA é idempotente", async () => {
    const repetido = await repositorio.criarBloqueio(
      bloqueio(sagaA, "2099-01-10T10:00:00.000Z", "2099-01-10T12:00:00.000Z")
    );

    expect(repetido.sagaId).toBe(sagaA);

    const ativos =
      await repositorio.listarBloqueiosAtivosDoRecurso(recursoId);

    expect(ativos).toHaveLength(1);
  });

  it("recusa um período sobreposto de outra SAGA", async () => {
    await expect(
      repositorio.criarBloqueio(
        bloqueio(randomUUID(), "2099-01-10T11:00:00.000Z", "2099-01-10T13:00:00.000Z")
      )
    ).rejects.toThrow("Já existe um bloqueio ativo neste período.");
  });

  it("aceita um período que começa quando o outro termina", async () => {
    const seguinte = await repositorio.criarBloqueio(
      bloqueio(randomUUID(), "2099-01-10T12:00:00.000Z", "2099-01-10T13:00:00.000Z")
    );

    expect(seguinte.status).toBe("ATIVO");
  });

  it("recusa recurso indisponível ou inexistente", async () => {
    await expect(
      repositorio.criarBloqueio(
        bloqueio(
          randomUUID(),
          "2099-01-11T10:00:00.000Z",
          "2099-01-11T11:00:00.000Z",
          recursoIndisponivelId
        )
      )
    ).rejects.toThrow("Recurso indisponível.");

    await expect(
      repositorio.criarBloqueio(
        bloqueio(
          randomUUID(),
          "2099-01-11T10:00:00.000Z",
          "2099-01-11T11:00:00.000Z",
          2147483000
        )
      )
    ).rejects.toThrow("Recurso não encontrado.");
  });

  it("libera o bloqueio, mantém o histórico e libera o período", async () => {
    expect(await repositorio.liberarBloqueio(sagaA)).toBe(true);

    const historico = await repositorio.buscarBloqueioPorSaga(sagaA);
    expect(historico?.status).toBe("LIBERADO");

    const outro = await repositorio.criarBloqueio(
      bloqueio(randomUUID(), "2099-01-10T10:00:00.000Z", "2099-01-10T11:00:00.000Z")
    );

    expect(outro.status).toBe("ATIVO");
  });

  it("não recria o bloqueio de uma SAGA já compensada", async () => {
    await expect(
      repositorio.criarBloqueio(
        bloqueio(sagaA, "2099-01-10T10:00:00.000Z", "2099-01-10T12:00:00.000Z")
      )
    ).rejects.toThrow("já foi liberado");
  });

  it("um bloqueio atrasado que chega depois da compensação é recusado", async () => {
    // A liberação chega primeiro (por exemplo, após um timeout)...
    const sagaAtrasada = randomUUID();

    expect(await repositorio.liberarBloqueio(sagaAtrasada)).toBe(false);

    // ...e o pedido de bloqueio original chega depois.
    await expect(
      repositorio.criarBloqueio(
        bloqueio(sagaAtrasada, "2099-02-01T10:00:00.000Z", "2099-02-01T11:00:00.000Z")
      )
    ).rejects.toThrow("já foi liberado");
  });
});
