export type StatusReserva =
  | "PENDENTE"
  | "CONFIRMADA"
  | "RECUSADA"
  | "CANCELADA";

export interface ReservaSolicitada {
  id: string;
  tipo: "RESERVA_SOLICITADA";
  payload: {
    reservaId: number;
    recurso: {
      id: number;
      nome?: string;
      tipo?: string;
      setor?: string;
    };
    solicitante: string;
    finalidade: string;
    inicio: string;
    fim: string;
    status: StatusReserva;
    ocorridoEm: string;
  };
}

export interface StatusAlterado {
  id: string;
  tipo: "RESERVA_STATUS_ALTERADO";
  payload: {
    reservaId: number;
    recursoId: number;
    status: StatusReserva;
    statusAnterior: StatusReserva;
    motivo: string | null;
    ocorridoEm: string;
  };
}

export type EventoReserva = ReservaSolicitada | StatusAlterado;

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const STATUS: string[] = ["PENDENTE", "CONFIRMADA", "RECUSADA", "CANCELADA"];

function inteiroPositivo(valor: unknown): boolean {
  return (
    Number.isInteger(valor) &&
    (valor as number) > 0 &&
    (valor as number) <= 2147483647
  );
}

function data(valor: unknown): boolean {
  return (
    typeof valor === "string" &&
    Number.isFinite(new Date(valor).getTime())
  );
}

function textoOpcional(valor: unknown): boolean {
  return valor === undefined || typeof valor === "string";
}

export function eventoValido(valor: unknown): valor is EventoReserva {
  if (!valor || typeof valor !== "object") {
    return false;
  }

  const evento = valor as EventoReserva;

  if (typeof evento.id !== "string" || !UUID.test(evento.id)) {
    return false;
  }

  const p = evento.payload as Record<string, unknown> | undefined;

  if (!p || typeof p !== "object" || !inteiroPositivo(p.reservaId)) {
    return false;
  }

  if (!STATUS.includes(p.status as string) || !data(p.ocorridoEm)) {
    return false;
  }

  if (evento.tipo === "RESERVA_SOLICITADA") {
    const recurso = p.recurso as Record<string, unknown> | undefined;

    return (
      !!recurso &&
      inteiroPositivo(recurso.id) &&
      textoOpcional(recurso.nome) &&
      textoOpcional(recurso.tipo) &&
      textoOpcional(recurso.setor) &&
      typeof p.solicitante === "string" &&
      typeof p.finalidade === "string" &&
      data(p.inicio) &&
      data(p.fim)
    );
  }

  if (evento.tipo === "RESERVA_STATUS_ALTERADO") {
    return (
      inteiroPositivo(p.recursoId) &&
      STATUS.includes(p.statusAnterior as string) &&
      (p.motivo === null || typeof p.motivo === "string")
    );
  }

  return false;
}
