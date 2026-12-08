import { NextResponse } from "next/server";

import { listarRecursosComFallback } from "../../../modules/catalogo/catalogo.client";
import { log } from "../../../infra/log";
import { comCorrelacao } from "../../../infra/rota";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = comCorrelacao(async () => {
  try {
    const { recursos, degradadoDesde } = await listarRecursosComFallback();

    // Com o Catálogo fora, a lista vem da última cópia e a tela avisa.
    return NextResponse.json(recursos, {
      headers: degradadoDesde
        ? { "x-reservamais-degradado": degradadoDesde }
        : undefined,
    });
  } catch (erro) {
    log.erro("Erro ao consultar serviço de Catálogo", erro);

    return NextResponse.json(
      {
        erro: "Serviço de Catálogo temporariamente indisponível.",
      },
      {
        status: 503,
      }
    );
  }
});
