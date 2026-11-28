import { NextResponse } from "next/server";
import { listarRecursosDoBanco } from "../../../modules/catalogo/catalogo.repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const recursos = await listarRecursosDoBanco();

    return NextResponse.json(recursos);
  } catch (erro) {
    console.error("Erro ao consultar recursos:", erro);

    return NextResponse.json(
      {
        erro: "Não foi possível consultar os recursos.",
      },
      {
        status: 500,
      }
    );
  }
}