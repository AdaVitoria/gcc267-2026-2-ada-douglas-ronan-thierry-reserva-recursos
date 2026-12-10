import { NextResponse } from "next/server";

import { pool } from "../../../infra/database";
import { estadosDosCircuitos } from "../../../infra/http-resiliente";
import { log } from "../../../infra/log";
import { comCorrelacao } from "../../../infra/rota";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = comCorrelacao(async () => {
  // Estado dos circuit breakers de cada dependência.
  const circuitos = estadosDosCircuitos();

  try {
    const resultado = await pool.query(
      "SELECT NOW() AS horario"
    );

    return NextResponse.json({
      sistema: "Reserva+",
      status: "online",
      bancoDeDados: "conectado",
      horario: resultado.rows[0].horario,
      circuitos,
    });
  } catch (erro) {
    log.erro("Erro de conexão com o banco", erro);

    return NextResponse.json(
      {
        sistema: "Reserva+",
        status: "erro",
        bancoDeDados: "desconectado",
        circuitos,
      },
      { status: 503 }
    );
  }
});
