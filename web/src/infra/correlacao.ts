import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";

/** Cabeçalho HTTP que carrega o correlation-id entre os serviços. */
export const CABECALHO_CORRELACAO = "x-correlation-id";

const contexto = new AsyncLocalStorage<{ correlationId: string }>();

const FORMATO_VALIDO = /^[A-Za-z0-9._-]{1,100}$/;

/** Correlation-id da requisição ou tarefa em andamento, se houver. */
export function obterCorrelationId(): string | undefined {
  return contexto.getStore()?.correlationId;
}

/** Executa `fn` com o correlation-id informado (ou um novo). */
export function executarComCorrelacao<T>(
  correlationId: string | null | undefined,
  fn: () => T
): T {
  const id =
    correlationId && FORMATO_VALIDO.test(correlationId)
      ? correlationId
      : randomUUID();

  return contexto.run({ correlationId: id }, fn);
}

/** Cabeçalhos para propagar o correlation-id em chamadas HTTP. */
export function cabecalhosDeCorrelacao(): Record<string, string> {
  const id = obterCorrelationId();
  return id ? { [CABECALHO_CORRELACAO]: id } : {};
}
