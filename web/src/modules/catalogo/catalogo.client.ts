import type { Recurso } from "./recurso";

function obterUrlCatalogo(): string {
  return (
    process.env.CATALOGO_URL ??
    "http://127.0.0.1:3001"
  ).replace(/\/+$/, "");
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
