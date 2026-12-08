import {
  CABECALHO_CORRELACAO,
  executarComCorrelacao,
  obterCorrelationId,
} from "./correlacao";
import { log } from "./log";

/**
 * Envolve um route handler: reaproveita o correlation-id recebido no
 * cabeçalho ou gera um novo, deixa-o disponível para logs, chamadas HTTP
 * e eventos do Outbox, registra a requisição e devolve o id no cabeçalho
 * da resposta.
 */
export function comCorrelacao(
  handler: (request: Request) => Promise<Response>
): (request: Request) => Promise<Response> {
  return (request: Request) =>
    executarComCorrelacao(
      request.headers.get(CABECALHO_CORRELACAO),
      async () => {
        const inicio = Date.now();
        const resposta = await handler(request);

        resposta.headers.set(
          CABECALHO_CORRELACAO,
          obterCorrelationId() ?? ""
        );

        log.info("Requisição concluída", {
          metodo: request.method,
          caminho: new URL(request.url).pathname,
          status: resposta.status,
          duracaoMs: Date.now() - inicio,
        });

        return resposta;
      }
    );
}
