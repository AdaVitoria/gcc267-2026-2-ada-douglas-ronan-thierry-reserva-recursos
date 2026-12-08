import { NextResponse } from "next/server";

import { obterPainelDoServico } from "../../../modules/consulta/consulta.client";
import { log } from "../../../infra/log";
import { comCorrelacao } from "../../../infra/rota";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Lê o painel do read model (CQRS) mantido pelo serviço de Consulta. */
export const GET = comCorrelacao(async () => {
  try {
    return NextResponse.json(await obterPainelDoServico());
  } catch (erro) {
    log.erro("Erro ao consultar o serviço de Consulta", erro);

    return NextResponse.json(
      { erro: "Serviço de Consulta temporariamente indisponível." },
      { status: 503 }
    );
  }
});
