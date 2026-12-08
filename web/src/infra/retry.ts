export interface OpcoesRetentativa {
  /** Total de tentativas, incluindo a primeira. */
  tentativas?: number;
  /** Espera antes da segunda tentativa; dobra a cada nova tentativa. */
  esperaInicialMs?: number;
  /** Decide se o erro merece nova tentativa. */
  deveRepetir?: (erro: unknown) => boolean;
  /** Espera injetável para os testes. */
  aguardar?: (ms: number) => Promise<void>;
}

const aguardarPadrao = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Repete a operação com espera exponencial e jitter. Use só em operações
 * idempotentes: consultas, ou comandos que podem ser repetidos sem efeito
 * duplicado (como o bloqueio e a liberação do Catálogo).
 */
export async function comRetentativas<T>(
  operacao: () => Promise<T>,
  opcoes: OpcoesRetentativa = {}
): Promise<T> {
  const tentativas = opcoes.tentativas ?? 3;
  const esperaInicial = opcoes.esperaInicialMs ?? 200;
  const deveRepetir = opcoes.deveRepetir ?? (() => true);
  const aguardar = opcoes.aguardar ?? aguardarPadrao;

  let ultimoErro: unknown;

  for (let tentativa = 1; tentativa <= tentativas; tentativa++) {
    try {
      return await operacao();
    } catch (erro) {
      ultimoErro = erro;

      if (tentativa === tentativas || !deveRepetir(erro)) {
        break;
      }

      const espera = esperaInicial * 2 ** (tentativa - 1);
      const jitter = Math.random() * espera * 0.2;

      await aguardar(espera + jitter);
    }
  }

  throw ultimoErro;
}
