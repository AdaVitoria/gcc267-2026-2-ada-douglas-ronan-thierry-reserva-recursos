import { pool } from "./database";

import type {
  Notificacao,
  TipoNotificacao,
} from "./notificacao";

const camposNotificacao = `
  id,
  reserva_id AS "reservaId",
  mensagem,
  tipo,
  lida,
  criado_em AS "criadaEm"
`;

type NotificacaoBanco = Omit<
  Notificacao,
  "criadaEm"
> & {
  criadaEm: Date;
};

function converterNotificacao(
  notificacao: NotificacaoBanco
): Notificacao {
  return {
    ...notificacao,
    criadaEm: notificacao.criadaEm.toISOString(),
  };
}

export async function registrarNotificacao(
  reservaId: number,
  tipo: TipoNotificacao,
  mensagem: string
): Promise<Notificacao> {
  const resultado = await pool.query<NotificacaoBanco>(
    `
      INSERT INTO notificacoes (
        reserva_id,
        tipo,
        mensagem
      )
      VALUES ($1, $2, $3)
      RETURNING ${camposNotificacao}
    `,
    [reservaId, tipo, mensagem]
  );

  return converterNotificacao(resultado.rows[0]);
}

export async function listarNotificacoes(): Promise<Notificacao[]> {
  const resultado = await pool.query<NotificacaoBanco>(`
    SELECT ${camposNotificacao}
    FROM notificacoes
    ORDER BY criado_em DESC, id DESC
  `);

  return resultado.rows.map(converterNotificacao);
}

export async function marcarComoLida(
  id: number
): Promise<boolean> {
  const resultado = await pool.query(
    `
      UPDATE notificacoes
      SET lida = TRUE
      WHERE id = $1
    `,
    [id]
  );

  return (resultado.rowCount ?? 0) > 0;
}
