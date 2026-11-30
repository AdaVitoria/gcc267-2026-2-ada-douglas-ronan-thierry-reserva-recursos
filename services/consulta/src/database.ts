import { Pool } from "pg";

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 30000,
  max: 10,
});

export async function verificarBanco(): Promise<boolean> {
  try {
    await pool.query("SELECT 1");
    return true;
  } catch (erro) {
    console.error("Erro na conexão com PostgreSQL:", erro);
    return false;
  }
}
