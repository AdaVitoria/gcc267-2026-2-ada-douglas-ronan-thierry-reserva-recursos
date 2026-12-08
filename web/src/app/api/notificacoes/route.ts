import { NextResponse } from "next/server";

import {
  listarNotificacoesDoServico,
  marcarComoLidaNoServico,
} from "@/modules/notificacao/notificacao.client";
import { log } from "@/infra/log";
import { comCorrelacao } from "@/infra/rota";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = comCorrelacao(async () => {
  try {
    const notificacoes =
      await listarNotificacoesDoServico();

    return NextResponse.json(notificacoes);
  } catch (erro) {
    log.erro("Erro ao listar notificações", erro);

    return NextResponse.json(
      {
        erro: "Serviço de notificações indisponível.",
      },
      { status: 503 }
    );
  }
});

export const PATCH = comCorrelacao(async (request: Request) => {
  const dados = await request.json().catch(() => null);
  const id = dados?.id;

  if (
    typeof id !== "number" ||
    !Number.isInteger(id) ||
    id <= 0 ||
    id > 2147483647
  ) {
    return NextResponse.json(
      { erro: "ID inválido." },
      { status: 400 }
    );
  }

  try {
    const atualizada =
      await marcarComoLidaNoServico(id);

    if (!atualizada) {
      return NextResponse.json(
        { erro: "Notificação não encontrada." },
        { status: 404 }
      );
    }

    return NextResponse.json({ sucesso: true });
  } catch (erro) {
    log.erro("Erro ao atualizar notificação", erro);

    return NextResponse.json(
      {
        erro: "Serviço de notificações indisponível.",
      },
      { status: 503 }
    );
  }
});
