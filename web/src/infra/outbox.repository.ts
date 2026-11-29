import type { PoolClient } from "pg";

import type {
  TipoNotificacao,
} from "../modules/notificacao/notificacao";

export async function registrarEventoNotificacao(
  cliente: PoolClient,
  reservaId: string,
  tipo: TipoNotificacao,
  mensagem: string
): Promise<void> {
  const payload = {
    reservaId: Number(reservaId),
    tipo,
    mensagem,
  };

  await cliente.query(
    `INSERT INTO outbox_eventos (
      tipo,
      agregado_id,
      payload
    )
    VALUES ($1, $2, $3::jsonb)`,
    [
      "NOTIFICACAO_SOLICITADA",
      Number(reservaId),
      JSON.stringify(payload),
    ]
  );
}
