import { recursos } from "./dados";

export function listarRecursos() {
  return recursos.map((recurso) => ({ ...recurso }));
}

export function buscarRecursoPorId(id: number) {
  return listarRecursos().find(
    (recurso) => recurso.id === id
  );
}

export function filtrarRecursos(
  busca: string = "",
  tipo: string = "",
  setor: string = ""
) {
  const termo = busca.trim().toLowerCase();

  return listarRecursos().filter((recurso) => {
    const correspondeNome = recurso.nome
      .toLowerCase()
      .includes(termo);

    const correspondeTipo =
      tipo === "" || recurso.tipo === tipo;

    const correspondeSetor =
      setor === "" || recurso.setor === setor;

    return (
      correspondeNome &&
      correspondeTipo &&
      correspondeSetor
    );
  });
}