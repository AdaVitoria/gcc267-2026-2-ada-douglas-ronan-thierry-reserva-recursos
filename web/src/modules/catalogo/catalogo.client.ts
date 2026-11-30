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
  const resposta = await fetch(
    `${obterUrlCatalogo()}/recursos`,
    {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    }
  );

  if (!resposta.ok) {
    throw new Error(
      `Erro ao consultar Catálogo: HTTP ${resposta.status}`
    );
  }

  return (await resposta.json()) as Recurso[];
}

export async function buscarRecursoDoServicoPorId(
  id: number
): Promise<Recurso | undefined> {
  const resposta = await fetch(
    `${obterUrlCatalogo()}/recursos/${id}`,
    {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    }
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

export async function criarBloqueioNoServico(
  dados: NovoBloqueio
): Promise<Bloqueio> {
  const resposta = await fetch(
    `${obterUrlCatalogo()}/bloqueios`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(dados),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    }
  );

  if (!resposta.ok) {
    await tratarErroCatalogo(resposta);
  }

  return (await resposta.json()) as Bloqueio;
}

export async function buscarBloqueioNoServico(
  sagaId: string
): Promise<Bloqueio | undefined> {
  const resposta = await fetch(
    `${obterUrlCatalogo()}/bloqueios/${encodeURIComponent(sagaId)}`,
    {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    }
  );

  if (resposta.status === 404) {
    return undefined;
  }

  if (!resposta.ok) {
    await tratarErroCatalogo(resposta);
  }

  return (await resposta.json()) as Bloqueio;
}

export async function liberarBloqueioNoServico(
  sagaId: string
): Promise<void> {
  const resposta = await fetch(
    `${obterUrlCatalogo()}/bloqueios/${encodeURIComponent(sagaId)}`,
    {
      method: "DELETE",
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    }
  );

  if (!resposta.ok) {
    await tratarErroCatalogo(resposta);
  }
}