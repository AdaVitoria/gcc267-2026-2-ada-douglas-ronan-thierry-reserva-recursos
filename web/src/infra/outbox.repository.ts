import type { PoolClient } from "pg";

import { obterCorrelationId } from "./correlacao";

import type {
  TipoNotificacao,
} from "../modules/notificacao/notificacao";

import type { Reserva } from "../modules/reserva/reserva";

/**
 * Tipos de evento publicados pelo contexto de Reserva. O tipo também é a
 * routing key no exchange do RabbitMQ.
 */
export type TipoEvento =
  | "NOTIFICACAO_SOLICITADA"
  | "RESERVA_SOLICITADA"
  | "RESERVA_STATUS_ALTERADO";

/** Dados do recurso copiados do Catálogo no momento da solicitação. */
export interface RecursoResumo {
  id: number;
  nome?: string;
  tipo?: string;
  setor?: string;
}

/** Grava o evento no Outbox, dentro da transação do chamador. */
export async function registrarEvento(
  cliente: PoolClient,
  tipo: TipoEvento,
  agregadoId: number,
  payload: Record<string, unknown>
): Promise<void> {
  await cliente.query(
    `INSERT INTO outbox_eventos (
      tipo,
      agregado_id,
      payload,
      correlation_id
    )
    VALUES ($1, $2, $3::jsonb, $4)`,
    [
      tipo,
      agregadoId,
      JSON.stringify(payload),
      obterCorrelationId() ?? null,
    ]
  );
}

export async function registrarEventoNotificacao(
  cliente: PoolClient,
  reservaId: string,
  tipo: TipoNotificacao,
  mensagem: string
): Promise<void> {
  await registrarEvento(
    cliente,
    "NOTIFICACAO_SOLICITADA",
    Number(reservaId),
    {
      reservaId: Number(reservaId),
      tipo,
      mensagem,
    }
  );
}

export async function registrarReservaSolicitada(
  cliente: PoolClient,
  reserva: Reserva,
  recurso: RecursoResumo
): Promise<void> {
  await registrarEvento(
    cliente,
    "RESERVA_SOLICITADA",
    Number(reserva.id),
    {
      reservaId: Number(reserva.id),
      recurso,
      solicitante: reserva.solicitante,
      finalidade: reserva.finalidade,
      inicio: reserva.inicio,
      fim: reserva.fim,
      status: reserva.status,
      ocorridoEm: reserva.criadaEm,
    }
  );
}

export async function registrarStatusAlterado(
  cliente: PoolClient,
  reserva: Reserva,
  statusAnterior: Reserva["status"],
  motivo?: string
): Promise<void> {
  await registrarEvento(
    cliente,
    "RESERVA_STATUS_ALTERADO",
    Number(reserva.id),
    {
      reservaId: Number(reserva.id),
      recursoId: reserva.recursoId,
      status: reserva.status,
      statusAnterior,
      motivo: motivo ?? null,
      ocorridoEm: new Date().toISOString(),
    }
  );
}
