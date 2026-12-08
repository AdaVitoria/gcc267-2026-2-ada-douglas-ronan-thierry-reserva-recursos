import { log } from "./log";

export type EstadoCircuito = "FECHADO" | "ABERTO" | "MEIO_ABERTO";

/** Chamada recusada sem tentar, porque o circuito está aberto. */
export class ErroCircuitoAberto extends Error {
  constructor(readonly circuito: string) {
    super(`Circuito ${circuito} aberto: dependência indisponível.`);
    this.name = "ErroCircuitoAberto";
  }
}

export interface OpcoesCircuito {
  /** Falhas seguidas que abrem o circuito. */
  limiteFalhas?: number;
  /** Tempo que o circuito fica aberto antes de testar de novo. */
  tempoAbertoMs?: number;
  /** Relógio injetável para os testes. */
  agora?: () => number;
}

/**
 * Circuit breaker com três estados:
 *
 * - FECHADO: as chamadas passam. Falhas seguidas são contadas; ao
 *   atingir o limite, o circuito abre.
 * - ABERTO: as chamadas falham na hora, sem esperar timeout, até passar
 *   o tempo de espera.
 * - MEIO_ABERTO: uma única chamada de teste passa. Se der certo, o
 *   circuito fecha; se falhar, abre de novo.
 */
export class CircuitBreaker {
  private estadoAtual: EstadoCircuito = "FECHADO";
  private falhasSeguidas = 0;
  private abertoEm = 0;
  private testeEmAndamento = false;

  private readonly limiteFalhas: number;
  private readonly tempoAbertoMs: number;
  private readonly agora: () => number;

  constructor(
    readonly nome: string,
    opcoes: OpcoesCircuito = {}
  ) {
    this.limiteFalhas = opcoes.limiteFalhas ?? 3;
    this.tempoAbertoMs = opcoes.tempoAbertoMs ?? 15_000;
    this.agora = opcoes.agora ?? Date.now;
  }

  get estado(): EstadoCircuito {
    if (
      this.estadoAtual === "ABERTO" &&
      this.agora() - this.abertoEm >= this.tempoAbertoMs
    ) {
      return "MEIO_ABERTO";
    }

    return this.estadoAtual;
  }

  async executar<T>(chamada: () => Promise<T>): Promise<T> {
    const estado = this.estado;

    if (estado === "ABERTO") {
      throw new ErroCircuitoAberto(this.nome);
    }

    if (estado === "MEIO_ABERTO") {
      // Só uma chamada de teste por vez.
      if (this.testeEmAndamento) {
        throw new ErroCircuitoAberto(this.nome);
      }

      this.mudarPara("MEIO_ABERTO");
      this.testeEmAndamento = true;
    }

    try {
      const resultado = await chamada();
      this.registrarSucesso();
      return resultado;
    } catch (erro) {
      this.registrarFalha(erro);
      throw erro;
    } finally {
      this.testeEmAndamento = false;
    }
  }

  private registrarSucesso(): void {
    this.falhasSeguidas = 0;

    if (this.estadoAtual !== "FECHADO") {
      this.mudarPara("FECHADO");
    }
  }

  private registrarFalha(erro: unknown): void {
    this.falhasSeguidas++;

    if (
      this.estadoAtual === "MEIO_ABERTO" ||
      this.falhasSeguidas >= this.limiteFalhas
    ) {
      this.abertoEm = this.agora();
      this.mudarPara("ABERTO", erro);
    }
  }

  private mudarPara(novo: EstadoCircuito, erro?: unknown): void {
    if (this.estadoAtual === novo) return;

    const anterior = this.estadoAtual;
    this.estadoAtual = novo;

    log.aviso(`Circuito ${this.nome}: ${anterior} -> ${novo}`, {
      circuito: this.nome,
      estado: novo,
      falhasSeguidas: this.falhasSeguidas,
      ...(erro instanceof Error ? { causa: erro.message } : {}),
    });
  }
}
