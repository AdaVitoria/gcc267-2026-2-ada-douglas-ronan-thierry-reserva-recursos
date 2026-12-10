import { chamarServico } from "../../infra/http-resiliente";
import type { Notificacao } from "./notificacao";

function urlNotificacao(caminho: string): string {
  return `${(
    process.env.NOTIFICACAO_URL ??
    "http://127.0.0.1:3002"
  ).replace(/\/+$/, "")}${caminho}`;
}

export async function listarNotificacoesDoServico(): Promise<Notificacao[]> {
  const resposta = await chamarServico(
    "notificacao",
    urlNotificacao("/notificacoes")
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
  // Marcar como lida pode ser repetido sem efeito duplicado.
  const resposta = await chamarServico(
    "notificacao",
    urlNotificacao("/notificacoes"),
    {
      method: "PATCH",
      idempotente: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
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
