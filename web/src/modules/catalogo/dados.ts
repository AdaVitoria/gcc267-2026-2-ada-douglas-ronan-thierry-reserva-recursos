import type { Recurso } from "./recurso";

export const recursos: Recurso[] = [
  {
    id: 1,
    nome: "Laboratório de Informática",
    tipo: "Laboratório",
    setor: "DCC",
    capacidade: "30 pessoas",
    disponivel: true,
  },
  {
    id: 2,
    nome: "Auditório Principal",
    tipo: "Espaço",
    setor: "Administração",
    capacidade: "100 pessoas",
    disponivel: true,
  },
  {
    id: 3,
    nome: "Projetor Multimídia",
    tipo: "Equipamento",
    setor: "DCC",
    capacidade: "1 unidade",
    disponivel: false,
  },
  {
    id: 4,
    nome: "Laboratório de Eletrônica",
    tipo: "Laboratório",
    setor: "Engenharia",
    capacidade: "20 pessoas",
    disponivel: true,
  },
  {
    id: 5,
    nome: "Sala de Reuniões",
    tipo: "Espaço",
    setor: "Administração",
    capacidade: "15 pessoas",
    disponivel: true,
  },
  {
    id: 6,
    nome: "Notebook Institucional",
    tipo: "Equipamento",
    setor: "DCC",
    capacidade: "1 unidade",
    disponivel: true,
  },
];