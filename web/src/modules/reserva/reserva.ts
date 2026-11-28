export type StatusReserva =
  | "PENDENTE"
  | "CONFIRMADA"
  | "RECUSADA"
  | "CANCELADA";

export interface Reserva {
  id: string;
  recursoId: number;
  solicitante: string;
  finalidade: string;
  inicio: string;
  fim: string;
  status: StatusReserva;
  criadaEm: string;
}

export interface NovaReserva {
  recursoId: number;
  solicitante: string;
  finalidade: string;
  inicio: string;
  fim: string;
}