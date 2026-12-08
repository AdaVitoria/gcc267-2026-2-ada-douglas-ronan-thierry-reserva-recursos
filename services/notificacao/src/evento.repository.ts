import { pool } from "./database";
import type { TipoNotificacao } from "./notificacao";

export interface EventoNotificacao {
  id: string;
  tipo: "NOTIFICACAO_SOLICITADA";
  payload: {
    reservaId: number;
    tipo: TipoNotificacao;
    mensagem: string;
  };
}

export async function processarEventoNotificacao(
  evento: EventoNotificacao
): Promise<boolean> {
  const resultado = await pool.query(
    `
      INSERT INTO notificacoes (
        evento_id,
        reserva_id,
        tipo,
        mensagem
      )
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (evento_id) DO NOTHING
    `,
    [
      evento.id,
      evento.payload.reservaId,
      evento.payload.tipo,
      evento.payload.mensagem,
    ]
  );

  return (resultado.rowCount ?? 0) > 0;
}
