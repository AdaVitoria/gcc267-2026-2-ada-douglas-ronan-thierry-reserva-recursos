import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";

import type { NextFunction, Request, Response } from "express";

const SERVICO = "notificacao";

/** Cabeçalho HTTP que carrega o correlation-id entre os serviços. */
export const CABECALHO_CORRELACAO = "x-correlation-id";

const contexto = new AsyncLocalStorage<{ correlationId: string }>();

const FORMATO_VALIDO = /^[A-Za-z0-9._-]{1,100}$/;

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

type Nivel = "info" | "aviso" | "erro";

/** Log estruturado em JSON, sempre com o correlation-id atual. */
function escrever(
  nivel: Nivel,
  mensagem: string,
  dados: Record<string, unknown> = {}
): void {
  const linha = JSON.stringify({
    ts: new Date().toISOString(),
    nivel,
    servico: SERVICO,
    correlationId: obterCorrelationId() ?? null,
    msg: mensagem,
    ...dados,
  });

  if (nivel === "erro") {
    console.error(linha);
  } else {
    console.log(linha);
  }
}

export const log = {
  info: (mensagem: string, dados?: Record<string, unknown>) =>
    escrever("info", mensagem, dados),

  aviso: (mensagem: string, dados?: Record<string, unknown>) =>
    escrever("aviso", mensagem, dados),

  erro: (
    mensagem: string,
    erro?: unknown,
    dados?: Record<string, unknown>
  ) =>
    escrever("erro", mensagem, {
      ...dados,
      ...(erro === undefined
        ? {}
        : { erro: erro instanceof Error ? erro.message : String(erro) }),
    }),
};

/**
 * Middleware Express: reaproveita o correlation-id recebido (ou gera um),
 * devolve-o na resposta e registra cada requisição, exceto /health.
 */
export function middlewareDeCorrelacao(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  executarComCorrelacao(req.get(CABECALHO_CORRELACAO), () => {
    const inicio = Date.now();

    res.setHeader(CABECALHO_CORRELACAO, obterCorrelationId() ?? "");

    if (req.path !== "/health") {
      res.on("finish", () => {
        log.info("Requisição concluída", {
          metodo: req.method,
          caminho: req.path,
          status: res.statusCode,
          duracaoMs: Date.now() - inicio,
        });
      });
    }

    next();
  });
}
