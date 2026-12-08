import { pool } from "../../infra/database";
import type { Recurso } from "./recurso";

export async function listarRecursosDoBanco(): Promise<Recurso[]> {
  const resultado = await pool.query<Recurso>(`
    SELECT
      id,
      nome,
      tipo,
      setor,
      capacidade,
      disponivel
    FROM recursos
    ORDER BY id
  `);

  return resultado.rows;
}

export async function buscarRecursoDoBancoPorId(
  id: number
): Promise<Recurso | undefined> {
  const resultado = await pool.query<Recurso>(
    `
      SELECT
        id,
        nome,
        tipo,
        setor,
        capacidade,
        disponivel
      FROM recursos
      WHERE id = $1
    `,
    [id]
  );

  return resultado.rows[0];
}