import type { Painel } from "./painel";

function obterUrlConsulta(): string {
  return (
    process.env.CONSULTA_URL ??
    "http://127.0.0.1:3003"
  ).replace(/\/+$/, "");
}

export async function obterPainelDoServico(): Promise<Painel> {
  const resposta = await fetch(`${obterUrlConsulta()}/painel`, {
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });

  if (!resposta.ok) {
    throw new Error(
      `Erro ao consultar o painel: HTTP ${resposta.status}`
    );
  }

  return (await resposta.json()) as Painel;
}
