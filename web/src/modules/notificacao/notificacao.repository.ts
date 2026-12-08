import type { PoolClient } from "pg";
import { pool } from "../../infra/database";
import type { Notificacao, TipoNotificacao } from "./notificacao";

export async function registrarNotificacao(
  cliente: PoolClient, reservaId: string, tipo: TipoNotificacao, mensagem: string
): Promise<void> {
  await cliente.query(
    "INSERT INTO notificacoes (reserva_id, tipo, mensagem) VALUES ($1, $2, $3)",
    [reservaId, tipo, mensagem]
  );
}

export async function listarNotificacoes(): Promise<Notificacao[]> {
  const resultado = await pool.query<Omit<Notificacao, "criadaEm"> & { criadaEm: Date }>(`
    SELECT id, reserva_id AS "reservaId", mensagem, tipo, lida, criado_em AS "criadaEm"
    FROM notificacoes ORDER BY criado_em DESC, id DESC
  `);
  return resultado.rows.map(n => ({ ...n, criadaEm: n.criadaEm.toISOString() }));
}

export async function marcarComoLida(id: number): Promise<boolean> {
  const resultado = await pool.query("UPDATE notificacoes SET lida = TRUE WHERE id = $1", [id]);
  return (resultado.rowCount ?? 0) > 0;
}
