import {
  CircuitBreaker,
  ErroCircuitoAberto,
  type EstadoCircuito,
} from "./circuit-breaker";
import { cabecalhosDeCorrelacao } from "./correlacao";
import { comRetentativas } from "./retry";

/** Falha técnica ao falar com outro serviço: rede, timeout ou 5xx. */
export class ErroServicoIndisponivel extends Error {
  constructor(
    readonly servico: string,
    mensagem: string
  ) {
    super(mensagem);
    this.name = "ErroServicoIndisponivel";
  }
}

const TIMEOUT_MS = Number(process.env.HTTP_TIMEOUT_MS ?? 2000);

const opcoesCircuito = {
  limiteFalhas: Number(process.env.CIRCUITO_LIMITE_FALHAS ?? 3),
  tempoAbertoMs: Number(process.env.CIRCUITO_TEMPO_ABERTO_MS ?? 15_000),
};

/** Um circuito por dependência: a queda de uma não afeta as outras. */
export const circuitos = {
  catalogo: new CircuitBreaker("catalogo", opcoesCircuito),
  notificacao: new CircuitBreaker("notificacao", opcoesCircuito),
  consulta: new CircuitBreaker("consulta", opcoesCircuito),
};

export type NomeServico = keyof typeof circuitos;

export function estadosDosCircuitos(): Record<NomeServico, EstadoCircuito> {
  return {
    catalogo: circuitos.catalogo.estado,
    notificacao: circuitos.notificacao.estado,
    consulta: circuitos.consulta.estado,
  };
}

export interface OpcoesChamada extends RequestInit {
  /**
   * Operações idempotentes são repetidas em caso de falha técnica.
   * Padrão: true para GET, PUT e DELETE; false para os demais.
   */
  idempotente?: boolean;
}

/**
 * Chama outro serviço com timeout, retentativas e circuit breaker, e
 * propaga o correlation-id. Respostas 4xx são devolvidas normalmente:
 * são respostas de negócio, não falhas da dependência.
 */
export async function chamarServico(
  servico: NomeServico,
  url: string,
  opcoes: OpcoesChamada = {}
): Promise<Response> {
  const { idempotente, headers, ...init } = opcoes;
  const metodo = (init.method ?? "GET").toUpperCase();
  const repetir =
    idempotente ?? ["GET", "PUT", "DELETE"].includes(metodo);

  return circuitos[servico].executar(() =>
    comRetentativas(
      async () => {
        let resposta: Response;

        try {
          resposta = await fetch(url, {
            ...init,
            headers: {
              ...(headers as Record<string, string> | undefined),
              ...cabecalhosDeCorrelacao(),
            },
            cache: "no-store",
            signal: AbortSignal.timeout(TIMEOUT_MS),
          });
        } catch (erro) {
          throw new ErroServicoIndisponivel(
            servico,
            `${servico} inacessível: ${
              erro instanceof Error ? erro.message : String(erro)
            }`
          );
        }

        if (resposta.status >= 500) {
          throw new ErroServicoIndisponivel(
            servico,
            `${servico} respondeu HTTP ${resposta.status}`
          );
        }

        return resposta;
      },
      {
        tentativas: repetir ? 3 : 1,
        deveRepetir: (erro) => !(erro instanceof ErroCircuitoAberto),
      }
    )
  );
}
