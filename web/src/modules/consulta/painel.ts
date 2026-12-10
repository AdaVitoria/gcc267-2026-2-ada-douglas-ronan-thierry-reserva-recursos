/** Formato do painel devolvido pelo serviço de Consulta (read model). */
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
