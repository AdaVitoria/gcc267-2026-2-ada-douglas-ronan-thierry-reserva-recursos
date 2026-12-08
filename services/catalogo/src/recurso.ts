export type TipoRecurso =
  | "Laboratório"
  | "Espaço"
  | "Equipamento";

export interface Recurso {
  id: number;
  nome: string;
  tipo: TipoRecurso;
  setor: string;
  capacidade: string;
  disponivel: boolean;
}