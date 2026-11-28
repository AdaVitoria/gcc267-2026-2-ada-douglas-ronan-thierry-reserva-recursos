import { NextResponse } from "next/server";
import { pool } from "../../../infra/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const resultado = await pool.query(
      "SELECT NOW() AS horario"
    );

    return NextResponse.json({
      sistema: "Reserva+",
      status: "online",
      bancoDeDados: "conectado",
      horario: resultado.rows[0].horario,
    });
  } catch (erro) {
    console.error("Erro de conexão:", erro);

    return NextResponse.json(
      {
        sistema: "Reserva+",
        status: "erro",
        bancoDeDados: "desconectado",
      },
      { status: 503 }
    );
  }
}