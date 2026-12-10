import { pool } from "./database";
import type { EventoReserva } from "./evento";

/**
 * Aplica um evento ao read model.
 *
 * - Idempotente: o evento é registrado em eventos_processados na mesma
 *   transação; uma reentrega é ignorada.
 * - Tolerante à ordem: o status só é substituído por um evento mais
 *   recente (atualizada_em), então um evento atrasado não desfaz um
 *   status mais novo.
 *
 * Retorna false quando o evento já tinha sido aplicado.
 */
export async function aplicarEvento(
  evento: EventoReserva
): Promise<boolean> {
  const cliente = await pool.connect();

  try {
    await cliente.query("BEGIN");

    const registro = await cliente.query(
      `
        INSERT INTO eventos_processados (evento_id, tipo)
        VALUES ($1, $2)
        ON CONFLICT (evento_id) DO NOTHING
      `,
      [evento.id, evento.tipo]
    );

    if ((registro.rowCount ?? 0) === 0) {
      await cliente.query("ROLLBACK");
      return false;
    }

    if (evento.tipo === "RESERVA_SOLICITADA") {
      const p = evento.payload;

      await cliente.query(
        `
          INSERT INTO visao_reservas (
            reserva_id, recurso_id, recurso_nome, recurso_tipo,
            recurso_setor, solicitante, finalidade, inicio, fim,
            status, solicitada_em, atualizada_em, total_eventos
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $11, 1)
          ON CONFLICT (reserva_id) DO UPDATE SET
            recurso_id = EXCLUDED.recurso_id,
            recurso_nome = EXCLUDED.recurso_nome,
            recurso_tipo = EXCLUDED.recurso_tipo,
            recurso_setor = EXCLUDED.recurso_setor,
            solicitante = EXCLUDED.solicitante,
            finalidade = EXCLUDED.finalidade,
            inicio = EXCLUDED.inicio,
            fim = EXCLUDED.fim,
            solicitada_em = EXCLUDED.solicitada_em,
            status = CASE
              WHEN visao_reservas.atualizada_em > EXCLUDED.atualizada_em
                THEN visao_reservas.status
              ELSE EXCLUDED.status
            END,
            atualizada_em = GREATEST(
              visao_reservas.atualizada_em,
              EXCLUDED.atualizada_em
            ),
            total_eventos = visao_reservas.total_eventos + 1
        `,
        [
          p.reservaId,
          p.recurso.id,
          p.recurso.nome ?? null,
          p.recurso.tipo ?? null,
          p.recurso.setor ?? null,
          p.solicitante,
          p.finalidade,
          p.inicio,
          p.fim,
          p.status,
          p.ocorridoEm,
        ]
      );
    } else {
      const p = evento.payload;

      await cliente.query(
        `
          INSERT INTO visao_reservas (
            reserva_id, recurso_id, status, motivo,
            atualizada_em, total_eventos
          )
          VALUES ($1, $2, $3, $4, $5, 1)
          ON CONFLICT (reserva_id) DO UPDATE SET
            status = CASE
              WHEN visao_reservas.atualizada_em > EXCLUDED.atualizada_em
                THEN visao_reservas.status
              ELSE EXCLUDED.status
            END,
            motivo = CASE
              WHEN visao_reservas.atualizada_em > EXCLUDED.atualizada_em
                THEN visao_reservas.motivo
              ELSE EXCLUDED.motivo
            END,
            atualizada_em = GREATEST(
              visao_reservas.atualizada_em,
              EXCLUDED.atualizada_em
            ),
            total_eventos = visao_reservas.total_eventos + 1
        `,
        [p.reservaId, p.recursoId, p.status, p.motivo, p.ocorridoEm]
      );
    }

    await cliente.query("COMMIT");

    return true;
  } catch (erro) {
    await cliente.query("ROLLBACK");
    throw erro;
  } finally {
    cliente.release();
  }
}
