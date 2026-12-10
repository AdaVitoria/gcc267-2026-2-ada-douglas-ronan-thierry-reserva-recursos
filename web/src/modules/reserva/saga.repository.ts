import type { PoolClient } from "pg";
import { obterCorrelationId } from "../../infra/correlacao";
import { pool } from "../../infra/database";

export type StatusSaga =
  | "INICIADA"
  | "RECURSO_BLOQUEADO"
  | "CONCLUIDA"
  | "COMPENSANDO"
  | "COMPENSADA"
  | "FALHA_COMPENSACAO";

export interface SagaReserva {
  id: string;
  reservaId: number;
  status: StatusSaga;
  tentativas: number;
  ultimoErro: string | null;
  criadaEm: Date;
  atualizadaEm: Date;
  finalizadaEm: Date | null;
  /** Correlation-id da requisição que iniciou a SAGA. */
  correlationId: string | null;
}

const camposSaga = `
  id,
  reserva_id AS "reservaId",
  status,
  tentativas,
  ultimo_erro AS "ultimoErro",
  criado_em AS "criadaEm",
  atualizado_em AS "atualizadaEm",
  finalizado_em AS "finalizadaEm",
  correlation_id AS "correlationId"
`;

export async function iniciarSaga(
  reservaId: number
): Promise<SagaReserva> {
  const resultado = await pool.query<SagaReserva>(
    `INSERT INTO sagas_reserva (reserva_id, correlation_id)
     VALUES ($1, $2)
     ON CONFLICT (reserva_id)
       WHERE status NOT IN ('COMPENSADA')
     DO UPDATE SET
       reserva_id = EXCLUDED.reserva_id
     RETURNING ${camposSaga}`,
    [reservaId, obterCorrelationId() ?? null]
  );

  return resultado.rows[0];
}

export async function buscarSagaPorId(
  id: string
): Promise<SagaReserva | undefined> {
  const resultado = await pool.query<SagaReserva>(
    `SELECT ${camposSaga}
     FROM sagas_reserva
     WHERE id = $1`,
    [id]
  );

  return resultado.rows[0];
}

export async function buscarSagaPorReserva(
  reservaId: number
): Promise<SagaReserva | undefined> {
  const resultado = await pool.query<SagaReserva>(
    `SELECT ${camposSaga}
     FROM sagas_reserva
     WHERE reserva_id = $1
       AND status <> 'COMPENSADA'
     ORDER BY criado_em DESC
     LIMIT 1`,
    [reservaId]
  );

  return resultado.rows[0];
}

export async function atualizarStatusSaga(
  id: string,
  statusEsperado: StatusSaga,
  novoStatus: StatusSaga,
  ultimoErro: string | null = null,
  cliente?: PoolClient
): Promise<SagaReserva> {
  const executor = cliente ?? pool;

  const resultado = await executor.query<SagaReserva>(
    `UPDATE sagas_reserva
     SET status = $3::varchar(30),
         ultimo_erro = $4,
         atualizado_em = NOW(),
         finalizado_em = CASE
           WHEN $3::varchar(30) IN ('CONCLUIDA', 'COMPENSADA')
           THEN NOW()
           ELSE NULL
         END
     WHERE id = $1
       AND status = $2
     RETURNING ${camposSaga}`,
    [id, statusEsperado, novoStatus, ultimoErro]
  );

  if (!resultado.rows[0]) {
    throw new Error(
      "SAGA não encontrada ou estado alterado."
    );
  }

  return resultado.rows[0];
}

export async function registrarTentativaSaga(
  id: string
): Promise<void> {
  await pool.query(
    `UPDATE sagas_reserva
     SET tentativas = tentativas + 1,
         atualizado_em = NOW()
     WHERE id = $1`,
    [id]
  );
}

export async function listarSagasPendentes():
  Promise<SagaReserva[]> {
  const resultado = await pool.query<SagaReserva>(
    `SELECT ${camposSaga}
     FROM sagas_reserva
     WHERE status IN (
       'INICIADA',
       'RECURSO_BLOQUEADO',
       'COMPENSANDO',
       'FALHA_COMPENSACAO'
     )
     OR (
       status = 'CONCLUIDA'
       AND EXISTS (
         SELECT 1
         FROM reservas
         WHERE reservas.id = sagas_reserva.reserva_id
           AND reservas.status = 'CANCELADA'
       )
     )
     ORDER BY atualizado_em ASC`
  );

  return resultado.rows;
}
