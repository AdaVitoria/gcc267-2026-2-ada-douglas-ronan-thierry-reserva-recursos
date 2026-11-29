export type TipoNotificacao =
  | "SOLICITACAO"
  | "APROVACAO"
  | "REJEICAO"
  | "CANCELAMENTO";

export type Notificacao = {
  id: number;
  reservaId: number;
  mensagem: string;
  tipo: TipoNotificacao;
  lida: boolean;
  criadaEm: string;
};
