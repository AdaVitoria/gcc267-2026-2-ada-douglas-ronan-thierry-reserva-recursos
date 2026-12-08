import { obterCorrelationId } from "./correlacao";

type Nivel = "info" | "aviso" | "erro";

/**
 * Log estruturado em JSON, uma linha por evento, sempre com o
 * correlation-id da requisição em andamento. O campo `ts` vem primeiro
 * para que linhas de vários serviços possam ser ordenadas com `sort`.
 */
function escrever(
  nivel: Nivel,
  mensagem: string,
  dados: Record<string, unknown> = {}
): void {
  const linha = JSON.stringify({
    ts: new Date().toISOString(),
    nivel,
    servico: "web",
    correlationId: dados.correlationId ?? obterCorrelationId() ?? null,
    msg: mensagem,
    ...dados,
  });

  if (nivel === "erro") {
    console.error(linha);
  } else {
    console.log(linha);
  }
}

function descreverErro(erro: unknown): string {
  return erro instanceof Error ? erro.message : String(erro);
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
      ...(erro === undefined ? {} : { erro: descreverErro(erro) }),
    }),
};
