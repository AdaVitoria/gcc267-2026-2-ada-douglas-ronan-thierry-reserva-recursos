import { chamarServico } from "../../infra/http-resiliente";
import { log } from "../../infra/log";
import type { Recurso } from "./recurso";

export interface NovoBloqueio {
  sagaId: string;
  reservaId: number;
  recursoId: number;
  inicio: string;
  fim: string;
}

export interface Bloqueio {
  id: string;
  sagaId: string;
  reservaId: number;
  recursoId: number;
  inicio: string;
  fim: string;
  status: "ATIVO" | "LIBERADO";
}

export class ErroCatalogo extends Error {
  constructor(
    mensagem: string,
    public readonly status: number
  ) {
    super(mensagem);
    this.name = "ErroCatalogo";
  }
}

function obterUrlCatalogo(): string {
  return (
    process.env.CATALOGO_URL ??
    "http://127.0.0.1:3001"
  ).replace(/\/+$/, "");
}

function urlCatalogo(caminho: string): string {
  return `${obterUrlCatalogo()}${caminho}`;
}

// Última lista obtida com sucesso: usada quando o Catálogo cai.
let ultimaListaRecursos:
  | { recursos: Recurso[]; obtidaEm: string }
  | undefined;

/** Converte uma resposta 4xx do Catálogo em ErroCatalogo com o status. */
async function tratarErroCatalogo(
  resposta: Response
): Promise<never> {
  let mensagem = `Erro no Catálogo: HTTP ${resposta.status}`;

  try {
    const dados = await resposta.json();

    if (typeof dados?.erro === "string") {
      mensagem = dados.erro;
    }
  } catch {
    // Preserva a mensagem padrão caso não exista JSON válido.
  }

  throw new ErroCatalogo(mensagem, resposta.status);
}

export async function listarRecursosDoServico(): Promise<Recurso[]> {
  const resposta = await chamarServico(
    "catalogo",
    urlCatalogo("/recursos")
  );

  if (!resposta.ok) {
    throw new Error(
      `Erro ao consultar Catálogo: HTTP ${resposta.status}`
    );
  }

  const recursos = (await resposta.json()) as Recurso[];

  ultimaListaRecursos = {
    recursos,
    obtidaEm: new Date().toISOString(),
  };

  return recursos;
}

export interface ListaRecursos {
  recursos: Recurso[];
  /** Data da cópia, quando o Catálogo está fora e a lista é antiga. */
  degradadoDesde?: string;
}

/**
 * Lista os recursos; com o Catálogo fora do ar, devolve a última lista
 * obtida, marcada como degradada. Sem cópia, propaga o erro.
 */
export async function listarRecursosComFallback(): Promise<ListaRecursos> {
  try {
    return { recursos: await listarRecursosDoServico() };
  } catch (erro) {
    if (!ultimaListaRecursos) {
      throw erro;
    }

    log.aviso("Catálogo indisponível: usando a última lista de recursos.", {
      obtidaEm: ultimaListaRecursos.obtidaEm,
      causa: erro instanceof Error ? erro.message : String(erro),
    });

    return {
      recursos: ultimaListaRecursos.recursos,
      degradadoDesde: ultimaListaRecursos.obtidaEm,
    };
  }
}

export async function buscarRecursoDoServicoPorId(
  id: number
): Promise<Recurso | undefined> {
  const resposta = await chamarServico(
    "catalogo",
    urlCatalogo(`/recursos/${id}`)
  );

  if (resposta.status === 404) {
    return undefined;
  }

  if (!resposta.ok) {
    throw new Error(
      `Erro ao consultar recurso: HTTP ${resposta.status}`
    );
  }

  return (await resposta.json()) as Recurso;
}

/**
 * Passo da SAGA: bloqueia o recurso no Catálogo. O Catálogo trata o
 * bloqueio como idempotente pelo sagaId, então a chamada pode ser
 * repetida com segurança depois de uma falha de rede.
 */
export async function criarBloqueioNoServico(
  dados: NovoBloqueio
): Promise<Bloqueio> {
  const resposta = await chamarServico("catalogo", urlCatalogo("/bloqueios"), {
    method: "POST",
    idempotente: true,
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(dados),
  });

  if (!resposta.ok) {
    await tratarErroCatalogo(resposta);
  }

  return (await resposta.json()) as Bloqueio;
}

export async function buscarBloqueioNoServico(
  sagaId: string
): Promise<Bloqueio | undefined> {
  const resposta = await chamarServico(
    "catalogo",
    urlCatalogo(`/bloqueios/${encodeURIComponent(sagaId)}`)
  );

  if (resposta.status === 404) {
    return undefined;
  }

  if (!resposta.ok) {
    await tratarErroCatalogo(resposta);
  }

  return (await resposta.json()) as Bloqueio;
}

/** Compensação da SAGA: libera o bloqueio (idempotente no Catálogo). */
export async function liberarBloqueioNoServico(
  sagaId: string
): Promise<void> {
  const resposta = await chamarServico(
    "catalogo",
    urlCatalogo(`/bloqueios/${encodeURIComponent(sagaId)}`),
    { method: "DELETE" }
  );

  if (!resposta.ok) {
    await tratarErroCatalogo(resposta);
  }
}
