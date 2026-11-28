import { pool } from "../../infra/database";
import type { NovaReserva, Reserva } from "./reserva";

const camposReserva = `
  id::text AS id,
  recurso_id AS "recursoId",
  solicitante,
  finalidade,
  inicio,
  fim,
  CASE
    WHEN status = 'REJEITADA' THEN 'RECUSADA'
    ELSE status
  END AS status,
  criado_em AS "criadaEm"
`;

type ReservaBanco = Omit<
  Reserva,
  "inicio" | "fim" | "criadaEm"
> & {
  inicio: Date;
  fim: Date;
  criadaEm: Date;
};

function converterReserva(reserva: ReservaBanco): Reserva {
  return {
    ...reserva,
    inicio: reserva.inicio.toISOString(),
    fim: reserva.fim.toISOString(),
    criadaEm: reserva.criadaEm.toISOString(),
  };
}

export async function listarReservasDoBanco(): Promise<Reserva[]> {
  const resultado = await pool.query<ReservaBanco>(`
    SELECT ${camposReserva}
    FROM reservas
    ORDER BY criado_em DESC
  `);

  return resultado.rows.map(converterReserva);
}

export async function buscarReservaDoBancoPorId(
  id: string
): Promise<Reserva | undefined> {
  const resultado = await pool.query<ReservaBanco>(
    `
      SELECT ${camposReserva}
      FROM reservas
      WHERE id = $1
    `,
    [id]
  );

  const reserva = resultado.rows[0];

  return reserva ? converterReserva(reserva) : undefined;
}

export async function criarReservaNoBanco(
  dados: NovaReserva
): Promise<Reserva> {
  const resultado = await pool.query<ReservaBanco>(
    `
      INSERT INTO reservas (
        recurso_id,
        solicitante,
        finalidade,
        inicio,
        fim,
        status
      )
      VALUES ($1, $2, $3, $4, $5, 'PENDENTE')
      RETURNING ${camposReserva}
    `,
    [
      dados.recursoId,
      dados.solicitante.trim(),
      dados.finalidade.trim(),
      dados.inicio,
      dados.fim,
    ]
  );

  return converterReserva(resultado.rows[0]);
}

export async function atualizarStatusReservaNoBanco(
  id: string,
  status: "CONFIRMADA" | "RECUSADA"
): Promise<Reserva> {
  const cliente = await pool.connect();

  try {
    await cliente.query("BEGIN");

    await cliente.query(
      "LOCK TABLE reservas IN SHARE ROW EXCLUSIVE MODE"
    );

    const resultado = await cliente.query<ReservaBanco>(
      `
        SELECT ${camposReserva}
        FROM reservas
        WHERE id = $1
      `,
      [id]
    );

    const reserva = resultado.rows[0];

    if (!reserva) {
      throw new Error("Reserva não encontrada.");
    }

    if (reserva.status !== "PENDENTE") {
      throw new Error(
        "Somente reservas pendentes podem ser aprovadas ou rejeitadas."
      );
    }

    if (status === "CONFIRMADA") {
      const conflito = await cliente.query(
        `
          SELECT id
          FROM reservas
          WHERE recurso_id = $1
            AND status = 'CONFIRMADA'
            AND id <> $2
            AND inicio < $4
            AND fim > $3
          LIMIT 1
        `,
        [
          reserva.recursoId,
          id,
          reserva.inicio,
          reserva.fim,
        ]
      );

      if (conflito.rows.length > 0) {
        throw new Error(
          "Já existe uma reserva confirmada nesse período."
        );
      }
    }

    const statusBanco =
      status === "RECUSADA" ? "REJEITADA" : "CONFIRMADA";

    const atualizada = await cliente.query<ReservaBanco>(
      `
        UPDATE reservas
        SET status = $1
        WHERE id = $2
        RETURNING ${camposReserva}
      `,
      [statusBanco, id]
    );

    await cliente.query("COMMIT");

    return converterReserva(atualizada.rows[0]);
  } catch (erro) {
    await cliente.query("ROLLBACK");
    throw erro;
  } finally {
    cliente.release();
  }
}