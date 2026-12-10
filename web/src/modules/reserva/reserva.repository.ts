import {
  registrarEventoNotificacao,
  registrarReservaSolicitada,
  registrarStatusAlterado,
  type RecursoResumo,
} from "../../infra/outbox.repository";
import { pool } from "../../infra/database";
import { atualizarStatusSaga } from "./saga.repository";
import type { NovaReserva, Reserva } from "./reserva";

const camposReserva = `
  id::text AS id,
  recurso_id AS "recursoId",
  solicitante,
  finalidade,
  inicio,
  fim,
  CASE
    WHEN status = 'REJEITADA' THEN 'RECUSADA'
    ELSE status
  END AS status,
  criado_em AS "criadaEm"
`;

type ReservaBanco = Omit<
  Reserva,
  "inicio" | "fim" | "criadaEm"
> & {
  inicio: Date;
  fim: Date;
  criadaEm: Date;
};

function converterReserva(
  reserva: ReservaBanco
): Reserva {
  return {
    ...reserva,
    inicio: reserva.inicio.toISOString(),
    fim: reserva.fim.toISOString(),
    criadaEm: reserva.criadaEm.toISOString(),
  };
}

export async function listarReservasDoBanco(): Promise<Reserva[]> {
  const resultado = await pool.query<ReservaBanco>(`
    SELECT ${camposReserva}
    FROM reservas
    ORDER BY criado_em DESC
  `);

  return resultado.rows.map(converterReserva);
}

export async function buscarReservaDoBancoPorId(
  id: string
): Promise<Reserva | undefined> {
  const resultado = await pool.query<ReservaBanco>(
    `
      SELECT ${camposReserva}
      FROM reservas
      WHERE id = $1
    `,
    [id]
  );

  const reserva = resultado.rows[0];

  return reserva
    ? converterReserva(reserva)
    : undefined;
}

export async function criarReservaNoBanco(
  dados: NovaReserva,
  recurso: RecursoResumo = { id: dados.recursoId }
): Promise<Reserva> {
  const cliente = await pool.connect();

  try {
    await cliente.query("BEGIN");

    const resultado = await cliente.query<ReservaBanco>(
      `
        INSERT INTO reservas (
          recurso_id,
          solicitante,
          finalidade,
          inicio,
          fim,
          status
        )
        VALUES ($1, $2, $3, $4, $5, 'PENDENTE')
        RETURNING ${camposReserva}
      `,
      [
        dados.recursoId,
        dados.solicitante.trim(),
        dados.finalidade.trim(),
        dados.inicio,
        dados.fim,
      ]
    );

    const reserva = converterReserva(resultado.rows[0]);

    const mensagem =
      `Solicitação de ${reserva.solicitante} registrada. Aguarde a aprovação.`;

    await registrarEventoNotificacao(
      cliente,
      reserva.id,
      "SOLICITACAO",
      mensagem
    );

    // Alimenta o read model (CQRS) do serviço de Consulta.
    await registrarReservaSolicitada(cliente, reserva, recurso);

    await cliente.query("COMMIT");

    return reserva;
  } catch (erro) {
    await cliente.query("ROLLBACK");
    throw erro;
  } finally {
    cliente.release();
  }
}

export interface OpcoesAtualizacaoStatus {
  /** Motivo acrescentado à notificação. */
  motivo?: string;

  /**
   * SAGA de aprovação que está confirmando a reserva. A confirmação só
   * acontece se a SAGA já bloqueou o recurso, e a SAGA é concluída na
   * mesma transação da reserva e do evento no Outbox.
   */
  sagaId?: string;
}

export async function atualizarStatusReservaNoBanco(
  id: string,
  status: "CONFIRMADA" | "RECUSADA" | "CANCELADA",
  opcoes: OpcoesAtualizacaoStatus = {}
): Promise<Reserva> {
  const cliente = await pool.connect();

  try {
    await cliente.query("BEGIN");

    await cliente.query(
      "LOCK TABLE reservas IN SHARE ROW EXCLUSIVE MODE"
    );

    const resultado = await cliente.query<ReservaBanco>(
      `
        SELECT ${camposReserva}
        FROM reservas
        WHERE id = $1
      `,
      [id]
    );

    const reserva = resultado.rows[0];

    if (!reserva) {
      throw new Error("Reserva não encontrada.");
    }

    const { sagaId } = opcoes;

    if (sagaId && status !== "CONFIRMADA") {
      throw new Error(
        "A conclusão da SAGA exige a confirmação da reserva."
      );
    }

    if (sagaId) {
      const saga = await cliente.query<{
        status: string;
      }>(
        `
          SELECT status
          FROM sagas_reserva
          WHERE id = $1
            AND reserva_id = $2
          FOR UPDATE
        `,
        [sagaId, id]
      );

      if (!saga.rows[0]) {
        throw new Error(
          "SAGA não encontrada para esta reserva."
        );
      }

      // Repetição de uma SAGA já concluída: nada a fazer.
      if (
        saga.rows[0].status === "CONCLUIDA" &&
        reserva.status === "CONFIRMADA"
      ) {
        await cliente.query("COMMIT");
        return converterReserva(reserva);
      }

      if (
        saga.rows[0].status !== "RECURSO_BLOQUEADO"
      ) {
        throw new Error(
          "A SAGA ainda não possui um bloqueio confirmado."
        );
      }
    }

    if (status === "CANCELADA") {
      if (
        reserva.status !== "PENDENTE" &&
        reserva.status !== "CONFIRMADA"
      ) {
        throw new Error(
          "Somente reservas pendentes ou confirmadas podem ser canceladas."
        );
      }
    } else if (reserva.status !== "PENDENTE") {
      throw new Error(
        "Somente reservas pendentes podem ser aprovadas ou rejeitadas."
      );
    }

    if (status === "CONFIRMADA") {
      const conflito = await cliente.query(
        `
          SELECT id
          FROM reservas
          WHERE recurso_id = $1
            AND status = 'CONFIRMADA'
            AND id <> $2
            AND inicio < $4
            AND fim > $3
          LIMIT 1
        `,
        [
          reserva.recursoId,
          id,
          reserva.inicio,
          reserva.fim,
        ]
      );

      if (conflito.rows.length > 0) {
        throw new Error(
          "Já existe uma reserva confirmada nesse período."
        );
      }
    }

    const statusBanco =
      status === "RECUSADA"
        ? "REJEITADA"
        : status;

    const atualizada = await cliente.query<ReservaBanco>(
      `
        UPDATE reservas
        SET status = $1
        WHERE id = $2
        RETURNING ${camposReserva}
      `,
      [statusBanco, id]
    );

    const tipo =
      status === "CANCELADA"
        ? "CANCELAMENTO"
        : status === "CONFIRMADA"
          ? "APROVACAO"
          : "REJEICAO";

    const acao =
      status === "CANCELADA"
        ? "cancelada"
        : status === "CONFIRMADA"
          ? "aprovada"
          : "recusada";

    const mensagem = opcoes.motivo
      ? `Reserva de ${reserva.solicitante} ${acao}: ${opcoes.motivo}`
      : `Reserva de ${reserva.solicitante} ${acao}.`;

    await registrarEventoNotificacao(
      cliente,
      id,
      tipo,
      mensagem
    );

    const reservaAtualizada = converterReserva(atualizada.rows[0]);

    await registrarStatusAlterado(
      cliente,
      reservaAtualizada,
      reserva.status,
      opcoes.motivo
    );

    if (sagaId) {
      await atualizarStatusSaga(
        sagaId,
        "RECURSO_BLOQUEADO",
        "CONCLUIDA",
        null,
        cliente
      );
    }

    await cliente.query("COMMIT");

    return reservaAtualizada;
  } catch (erro) {
    await cliente.query("ROLLBACK");
    throw erro;
  } finally {
    cliente.release();
  }
}
