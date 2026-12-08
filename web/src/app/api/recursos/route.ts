import { NextResponse } from "next/server";
import { listarRecursosDoServico } from "../../../modules/catalogo/catalogo.client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const recursos = await listarRecursosDoServico();

    return NextResponse.json(recursos);
  } catch (erro) {
    console.error("Erro ao consultar serviço de Catálogo:", erro);

    return NextResponse.json(
      {
        erro: "Serviço de Catálogo temporariamente indisponível.",
      },
      {
        status: 503,
      }
    );
  }
}
