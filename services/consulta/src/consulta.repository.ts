import { pool } from "./database";
import type { StatusReserva } from "./evento";

export interface Painel {
  totais: {
    total: number;
    pendentes: number;
    confirmadas: number;
    recusadas: number;
    canceladas: number;
  };
  porSetor: {
    setor: string;
    total: number;
    pendentes: number;
    confirmadas: number;
  }[];
  recursosMaisReservados: {
    recursoId: number;
    nome: string;
    confirmadas: number;
  }[];
  eventosProcessados: number;
  atualizadoEm: string | null;
}

export interface ReservaVisao {
  reservaId: number;
  recursoId: number;
  recursoNome: string | null;
  recursoTipo: string | null;
  recursoSetor: string | null;
  solicitante: string | null;
  finalidade: string | null;
  inicio: string | null;
  fim: string | null;
  status: StatusReserva;
  motivo: string | null;
  atualizadaEm: string;
}

export interface FiltrosReservas {
  status?: StatusReserva;
  setor?: string;
  recursoId?: number;
}

/** Indicadores do painel, lidos só do read model. */
export async function obterPainel(): Promise<Painel> {
  const [totais, porSetor, recursos, eventos] = await Promise.all([
    pool.query(`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE status = 'PENDENTE')::int AS pendentes,
        COUNT(*) FILTER (WHERE status = 'CONFIRMADA')::int AS confirmadas,
        COUNT(*) FILTER (WHERE status = 'RECUSADA')::int AS recusadas,
        COUNT(*) FILTER (WHERE status = 'CANCELADA')::int AS canceladas
      FROM visao_reservas
    `),
    pool.query(`
      SELECT
        COALESCE(recurso_setor, 'Não informado') AS setor,
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE status = 'PENDENTE')::int AS pendentes,
        COUNT(*) FILTER (WHERE status = 'CONFIRMADA')::int AS confirmadas
      FROM visao_reservas
      GROUP BY 1
      ORDER BY total DESC, setor
    `),
    pool.query(`
      SELECT
        recurso_id AS "recursoId",
        COALESCE(MAX(recurso_nome), 'Recurso #' || recurso_id) AS nome,
        COUNT(*) FILTER (WHERE status = 'CONFIRMADA')::int AS confirmadas
      FROM visao_reservas
      GROUP BY recurso_id
      HAVING COUNT(*) FILTER (WHERE status = 'CONFIRMADA') > 0
      ORDER BY confirmadas DESC, nome
      LIMIT 5
    `),
    pool.query(`
      SELECT COUNT(*)::int AS total, MAX(processado_em) AS ultimo
      FROM eventos_processados
    `),
  ]);

  const ultimo = eventos.rows[0].ultimo as Date | null;

  return {
    totais: totais.rows[0],
    porSetor: porSetor.rows,
    recursosMaisReservados: recursos.rows,
    eventosProcessados: eventos.rows[0].total,
    atualizadoEm: ultimo ? ultimo.toISOString() : null,
  };
}

/** Lista de reservas com filtros, lida só do read model. */
export async function listarReservas(
  filtros: FiltrosReservas
): Promise<ReservaVisao[]> {
  const condicoes: string[] = [];
  const valores: unknown[] = [];

  if (filtros.status) {
    valores.push(filtros.status);
    condicoes.push(`status = $${valores.length}`);
  }

  if (filtros.setor) {
    valores.push(filtros.setor);
    condicoes.push(`recurso_setor = $${valores.length}`);
  }

  if (filtros.recursoId) {
    valores.push(filtros.recursoId);
    condicoes.push(`recurso_id = $${valores.length}`);
  }

  const where = condicoes.length
    ? `WHERE ${condicoes.join(" AND ")}`
    : "";

  const resultado = await pool.query(
    `
      SELECT
        reserva_id AS "reservaId",
        recurso_id AS "recursoId",
        recurso_nome AS "recursoNome",
        recurso_tipo AS "recursoTipo",
        recurso_setor AS "recursoSetor",
        solicitante,
        finalidade,
        inicio,
        fim,
        status,
        motivo,
        atualizada_em AS "atualizadaEm"
      FROM visao_reservas
      ${where}
      ORDER BY inicio NULLS LAST, reserva_id
      LIMIT 200
    `,
    valores
  );

  return resultado.rows.map((linha) => ({
    ...linha,
    inicio: linha.inicio?.toISOString() ?? null,
    fim: linha.fim?.toISOString() ?? null,
    atualizadaEm: linha.atualizadaEm.toISOString(),
  }));
}
