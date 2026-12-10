import { executarComCorrelacao } from "../../infra/correlacao";
import { sagaPool } from "../../infra/database";
import { log } from "../../infra/log";

import {
  criarBloqueioNoServico,
  liberarBloqueioNoServico,
} from "../catalogo/catalogo.client";

import {
  buscarReservaDoBancoPorId,
  atualizarStatusReservaNoBanco,
} from "./reserva.repository";

import {
  iniciarSaga,
  buscarSagaPorId,
  buscarSagaPorReserva,
  atualizarStatusSaga,
  registrarTentativaSaga,
  listarSagasPendentes,
} from "./saga.repository";

import type { SagaReserva } from "./saga.repository";
import type { Reserva } from "./reserva";

function obterMensagemErro(erro: unknown): string {
  return erro instanceof Error
    ? erro.message
    : String(erro);
}

function validarId(id: string): number {
  const reservaId = Number(id);

  if (
    !Number.isSafeInteger(reservaId) ||
    reservaId <= 0 ||
    reservaId > 2147483647
  ) {
    throw new Error("ID de reserva inválido.");
  }

  return reservaId;
}

async function comBloqueioReserva<T>(
  reservaId: number,
  operacao: () => Promise<T>
): Promise<T> {
  const cliente = await sagaPool.connect();

  try {
    const resultado = await cliente.query<{
      adquirido: boolean;
    }>(
      `SELECT pg_try_advisory_lock(
        $1::integer,
        $2::integer
      ) AS adquirido`,
      [5005, reservaId]
    );

    if (!resultado.rows[0].adquirido) {
      throw new Error(
        "Esta reserva está sendo processada. Tente novamente."
      );
    }

    return await operacao();
  } finally {
    try {
      await cliente.query(
        "SELECT pg_advisory_unlock($1::integer, $2::integer)",
        [5005, reservaId]
      );

      cliente.release();
    } catch {
      cliente.release(true);
    }
  }
}

async function compensarSaga(
  saga: SagaReserva,
  motivo: string
): Promise<void> {
  let atual = await buscarSagaPorId(saga.id);

  if (!atual) {
    throw new Error("SAGA não encontrada.");
  }

  if (atual.status === "COMPENSADA") {
    return;
  }

  if (atual.status === "CONCLUIDA") {
    const reserva = await buscarReservaDoBancoPorId(
      String(atual.reservaId)
    );

    if (reserva?.status !== "CANCELADA") {
      return;
    }
  }

  if (atual.status !== "COMPENSANDO") {
    atual = await atualizarStatusSaga(
      atual.id,
      atual.status,
      "COMPENSANDO",
      motivo
    );
  }

  try {
    await liberarBloqueioNoServico(atual.id);
  } catch (erro) {
    await atualizarStatusSaga(
      atual.id,
      "COMPENSANDO",
      "FALHA_COMPENSACAO",
      `${motivo}; compensação: ${obterMensagemErro(erro)}`
    );

    throw erro;
  }

  await atualizarStatusSaga(
    atual.id,
    "COMPENSANDO",
    "COMPENSADA",
    motivo
  );

  log.info("SAGA compensada", { sagaId: atual.id, motivo });
}

async function processarSaga(
  saga: SagaReserva
): Promise<Reserva> {
  await registrarTentativaSaga(saga.id);

  try {
    const reserva = await buscarReservaDoBancoPorId(
      String(saga.reservaId)
    );

    if (!reserva) {
      throw new Error("Reserva não encontrada.");
    }

    if (
      saga.status === "CONCLUIDA" &&
      reserva.status === "CONFIRMADA"
    ) {
      return reserva;
    }

    if (
      saga.status === "COMPENSANDO" ||
      saga.status === "FALHA_COMPENSACAO"
    ) {
      throw new Error(
        saga.ultimoErro ?? "Compensação pendente."
      );
    }

    if (reserva.status !== "PENDENTE") {
      throw new Error(
        "Somente reservas pendentes podem ser aprovadas."
      );
    }

    if (saga.status === "INICIADA") {
      await criarBloqueioNoServico({
        sagaId: saga.id,
        reservaId: saga.reservaId,
        recursoId: reserva.recursoId,
        inicio: reserva.inicio,
        fim: reserva.fim,
      });

      saga = await atualizarStatusSaga(
        saga.id,
        "INICIADA",
        "RECURSO_BLOQUEADO"
      );

      log.info("SAGA: recurso bloqueado no Catálogo", {
        sagaId: saga.id,
        reservaId: saga.reservaId,
      });
    }

    const confirmada =
      await atualizarStatusReservaNoBanco(
        reserva.id,
        "CONFIRMADA",
        { sagaId: saga.id }
      );

    log.info("SAGA concluída", {
      sagaId: saga.id,
      reservaId: saga.reservaId,
    });

    return confirmada;
  } catch (erro) {
    const mensagem = obterMensagemErro(erro);

    log.erro("SAGA: falha, iniciando compensação", erro, {
      sagaId: saga.id,
      reservaId: saga.reservaId,
    });

    const atual = await buscarSagaPorId(saga.id);

    if (!atual) {
      throw erro;
    }

    if (atual.status === "CONCLUIDA") {
      const reserva = await buscarReservaDoBancoPorId(
        String(atual.reservaId)
      );

      if (reserva?.status === "CONFIRMADA") {
        return reserva;
      }

      throw erro;
    }

    await compensarSaga(atual, mensagem);

    throw erro;
  }
}

export async function aprovarReservaComSaga(
  id: string
): Promise<Reserva> {
  const reservaId = validarId(id);

  return comBloqueioReserva(reservaId, async () => {
    const reserva = await buscarReservaDoBancoPorId(id);

    if (!reserva) {
      throw new Error("Reserva não encontrada.");
    }

    if (reserva.status === "CONFIRMADA") {
      const saga = await buscarSagaPorReserva(reservaId);

      if (saga?.status === "CONCLUIDA") {
        return reserva;
      }
    }

    if (reserva.status !== "PENDENTE") {
      throw new Error(
        "Somente reservas pendentes podem ser aprovadas."
      );
    }

    const saga = await iniciarSaga(reservaId);

    log.info("SAGA iniciada", { sagaId: saga.id, reservaId });

    return processarSaga(saga);
  });
}

export async function encerrarReservaComSaga(
  id: string,
  status: "CANCELADA" | "RECUSADA"
): Promise<Reserva> {
  const reservaId = validarId(id);

  return comBloqueioReserva(reservaId, async () => {
    const reserva = await buscarReservaDoBancoPorId(id);

    if (!reserva) {
      throw new Error("Reserva não encontrada.");
    }

    const atualizada =
      reserva.status === status
        ? reserva
        : await atualizarStatusReservaNoBanco(id, status);

    const saga = await buscarSagaPorReserva(reservaId);

    if (saga) {
      try {
        await compensarSaga(
          saga,
          `Reserva ${status.toLowerCase()}.`
        );
      } catch (erro) {
        log.erro("SAGA: liberação pendente, será retomada", erro, {
          sagaId: saga.id,
        });
      }
    }

    return atualizada;
  });
}

export async function recuperarSagasPendentes():
  Promise<void> {
  const pendentes = await listarSagasPendentes();

  for (const saga of pendentes) {
    // Os logs da recuperação carregam o correlation-id da requisição
    // que iniciou a SAGA.
    await executarComCorrelacao(saga.correlationId, () =>
      recuperarSaga(saga)
    );
  }
}

async function recuperarSaga(saga: SagaReserva): Promise<void> {
  try {
    await comBloqueioReserva(
      saga.reservaId,
      async () => {
        const atual = await buscarSagaPorId(saga.id);

        if (!atual || atual.status === "COMPENSADA") {
          return;
        }

        const reserva = await buscarReservaDoBancoPorId(
          String(atual.reservaId)
        );

        if (
          reserva?.status === "CANCELADA" ||
          reserva?.status === "RECUSADA" ||
          atual.status === "COMPENSANDO" ||
          atual.status === "FALHA_COMPENSACAO"
        ) {
          await registrarTentativaSaga(atual.id);

          await compensarSaga(
            atual,
            atual.ultimoErro ?? "Recuperação da compensação."
          );

          return;
        }

        if (atual.status === "CONCLUIDA") {
          return;
        }

        await processarSaga(atual);
      }
    );
  } catch (erro) {
    log.erro("SAGA: falha na recuperação", erro, {
      sagaId: saga.id,
    });
  }
}
