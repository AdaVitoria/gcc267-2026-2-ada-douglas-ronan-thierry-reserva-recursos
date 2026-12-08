import type { Notificacao } from "./notificacao";

const NOTIFICACAO_URL = (
  process.env.NOTIFICACAO_URL ??
  "http://127.0.0.1:3002"
).replace(/\/+$/, "");

export async function listarNotificacoesDoServico(): Promise<Notificacao[]> {
  const resposta = await fetch(
    `${NOTIFICACAO_URL}/notificacoes`,
    {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    }
  );

  if (!resposta.ok) {
    throw new Error(
      `Erro ao consultar notificações: HTTP ${resposta.status}`
    );
  }

  return (await resposta.json()) as Notificacao[];
}

export async function marcarComoLidaNoServico(
  id: number
): Promise<boolean> {
  const resposta = await fetch(
    `${NOTIFICACAO_URL}/notificacoes`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ id }),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    }
  );

  if (resposta.status === 404) {
    return false;
  }

  if (!resposta.ok) {
    throw new Error(
      `Erro ao atualizar notificação: HTTP ${resposta.status}`
    );
  }

  return true;
}
