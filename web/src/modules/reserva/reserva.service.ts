import type { NovaReserva, Reserva } from "./reserva";

export function validarSolicitacao(dados: NovaReserva) {
  if (!dados.solicitante.trim()) {
    throw new Error("Informe o solicitante.");
  }

  if (!dados.finalidade.trim()) {
    throw new Error("Informe a finalidade da reserva.");
  }

  if (!dados.inicio || !dados.fim) {
    throw new Error("Informe o período da reserva.");
  }

  const inicio = new Date(dados.inicio).getTime();
  const fim = new Date(dados.fim).getTime();

  if (!Number.isFinite(inicio) || !Number.isFinite(fim)) {
    throw new Error("Informe datas e horários válidos.");
  }
  
  const dataInicio = new Date(dados.inicio);
const dataFim = new Date(dados.fim);

if (
  dataInicio.getMinutes() !== 0 ||
  dataFim.getMinutes() !== 0 ||
  dataInicio.getSeconds() !== 0 ||
  dataFim.getSeconds() !== 0 ||
  dataInicio.getMilliseconds() !== 0 ||
  dataFim.getMilliseconds() !== 0
) {
  throw new Error(
    "Selecione horários inteiros, sem minutos ou segundos."
  );
}

  if (fim <= inicio) {
    throw new Error(
      "O horário final deve ser posterior ao inicial."
    );
  }

  if (inicio < Date.now()) {
    throw new Error(
      "Não é possível reservar um período no passado."
    );
  }
}

export function existeConflito(
  dados: NovaReserva,
  reservas: Reserva[]
): boolean {
  const inicio = new Date(dados.inicio).getTime();
  const fim = new Date(dados.fim).getTime();

  return reservas.some((reserva) => {
    if (reserva.recursoId !== dados.recursoId) {
      return false;
    }

    if (reserva.status !== "CONFIRMADA") {
      return false;
    }

    const inicioExistente = new Date(
      reserva.inicio
    ).getTime();

    const fimExistente = new Date(
      reserva.fim
    ).getTime();

    return (
      inicio < fimExistente &&
      fim > inicioExistente
    );
  });
}