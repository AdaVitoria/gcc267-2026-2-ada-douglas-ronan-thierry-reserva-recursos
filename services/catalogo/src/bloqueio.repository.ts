import { pool } from "./database";

export interface NovoBloqueio {
  sagaId: string;
  reservaId: number;
  recursoId: number;
  inicio: string;
  fim: string;
}

export interface Bloqueio {
  id: string;
  sagaId: string;
  reservaId: number;
  recursoId: number;
  inicio: Date;
  fim: Date;
  status: "ATIVO" | "LIBERADO";
}

const camposBloqueio = `
  id,
  saga_id AS "sagaId",
  reserva_id AS "reservaId",
  recurso_id AS "recursoId",
  inicio,
  fim,
  status
`;

export async function criarBloqueio(
  dados: NovoBloqueio
): Promise<Bloqueio> {
  const cliente = await pool.connect();

  try {
    await cliente.query("BEGIN");

    await cliente.query(
      "LOCK TABLE bloqueios IN SHARE ROW EXCLUSIVE MODE"
    );

    const compensacao = await cliente.query(
      `SELECT saga_id
       FROM bloqueios_compensados
       WHERE saga_id = $1`,
      [dados.sagaId]
    );

    if (compensacao.rows.length > 0) {
      throw new Error(
        "O bloqueio desta SAGA já foi liberado."
      );
    }

    const existente = await cliente.query<Bloqueio>(
      `SELECT ${camposBloqueio}
       FROM bloqueios
       WHERE saga_id = $1`,
      [dados.sagaId]
    );

    if (existente.rows.length > 0) {
      const bloqueio = existente.rows[0];

      if (
        bloqueio.reservaId !== dados.reservaId ||
        bloqueio.recursoId !== dados.recursoId ||
        bloqueio.inicio.getTime() !==
          new Date(dados.inicio).getTime() ||
        bloqueio.fim.getTime() !==
          new Date(dados.fim).getTime()
      ) {
        throw new Error(
          "Identificador da SAGA associado a outro bloqueio."
        );
      }

      if (bloqueio.status === "LIBERADO") {
        throw new Error(
          "O bloqueio desta SAGA já foi liberado."
        );
      }

      await cliente.query("COMMIT");

      return bloqueio;
    }

    const recurso = await cliente.query<{
      disponivel: boolean;
    }>(
      `SELECT disponivel
       FROM recursos
       WHERE id = $1
       FOR UPDATE`,
      [dados.recursoId]
    );

    if (recurso.rows.length === 0) {
      throw new Error("Recurso não encontrado.");
    }

    if (!recurso.rows[0].disponivel) {
      throw new Error("Recurso indisponível.");
    }

    const conflito = await cliente.query(
      `SELECT id
       FROM bloqueios
       WHERE recurso_id = $1
         AND status = 'ATIVO'
         AND inicio < $3
         AND fim > $2
       LIMIT 1`,
      [dados.recursoId, dados.inicio, dados.fim]
    );

    if (conflito.rows.length > 0) {
      throw new Error(
        "Já existe um bloqueio ativo neste período."
      );
    }

    const resultado = await cliente.query<Bloqueio>(
      `INSERT INTO bloqueios (
        saga_id,
        reserva_id,
        recurso_id,
        inicio,
        fim,
        status
      )
      VALUES ($1, $2, $3, $4, $5, 'ATIVO')
      RETURNING ${camposBloqueio}`,
      [
        dados.sagaId,
        dados.reservaId,
        dados.recursoId,
        dados.inicio,
        dados.fim,
      ]
    );

    await cliente.query("COMMIT");

    return resultado.rows[0];
  } catch (erro) {
    await cliente.query("ROLLBACK");
    throw erro;
  } finally {
    cliente.release();
  }
}

export async function liberarBloqueio(
  sagaId: string
): Promise<boolean> {
  const cliente = await pool.connect();

  try {
    await cliente.query("BEGIN");

    await cliente.query(
      "LOCK TABLE bloqueios IN SHARE ROW EXCLUSIVE MODE"
    );

    await cliente.query(
      `INSERT INTO bloqueios_compensados (saga_id)
       VALUES ($1)
       ON CONFLICT (saga_id) DO NOTHING`,
      [sagaId]
    );

    const resultado = await cliente.query(
      `UPDATE bloqueios
       SET status = 'LIBERADO',
           liberado_em = COALESCE(liberado_em, NOW())
       WHERE saga_id = $1`,
      [sagaId]
    );

    await cliente.query("COMMIT");

    return (resultado.rowCount ?? 0) > 0;
  } catch (erro) {
    await cliente.query("ROLLBACK");
    throw erro;
  } finally {
    cliente.release();
  }
}

export async function buscarBloqueioPorSaga(
  sagaId: string
): Promise<Bloqueio | undefined> {
  const resultado = await pool.query<Bloqueio>(
    `SELECT ${camposBloqueio}
     FROM bloqueios
     WHERE saga_id = $1`,
    [sagaId]
  );

  return resultado.rows[0];
}

/** Bloqueios ativos de um recurso, em ordem de início. */
export async function listarBloqueiosAtivosDoRecurso(
  recursoId: number
): Promise<Bloqueio[]> {
  const resultado = await pool.query<Bloqueio>(
    `SELECT ${camposBloqueio}
     FROM bloqueios
     WHERE recurso_id = $1
       AND status = 'ATIVO'
     ORDER BY inicio`,
    [recursoId]
  );

  return resultado.rows;
}
