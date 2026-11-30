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

const TIPOS_VALIDOS: string[] = [
  "SOLICITACAO",
  "APROVACAO",
  "REJEICAO",
  "CANCELAMENTO",
];

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function eventoValido(
  valor: unknown
): valor is EventoNotificacao {
  if (!valor || typeof valor !== "object") {
    return false;
  }

  const evento = valor as EventoNotificacao;

  return (
    typeof evento.id === "string" &&
    UUID.test(evento.id) &&
    evento.tipo === "NOTIFICACAO_SOLICITADA" &&
    !!evento.payload &&
    Number.isInteger(evento.payload.reservaId) &&
    evento.payload.reservaId > 0 &&
    evento.payload.reservaId <= 2147483647 &&
    TIPOS_VALIDOS.includes(evento.payload.tipo) &&
    typeof evento.payload.mensagem === "string" &&
    evento.payload.mensagem.trim().length > 0
  );
}
