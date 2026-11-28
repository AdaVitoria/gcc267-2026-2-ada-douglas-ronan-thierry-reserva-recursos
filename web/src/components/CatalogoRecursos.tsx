"use client";

import { useState } from "react";
import {
  listarRecursos,
  filtrarRecursos,
} from "../modules/catalogo/catalogo.service";

export default function CatalogoRecursos() {
  const [busca, setBusca] = useState("");
  const [tipo, setTipo] = useState("");
  const [setor, setSetor] = useState("");

  const todosRecursos = listarRecursos();

  const tipos = [
    ...new Set(todosRecursos.map((r) => r.tipo)),
  ];

  const setores = [
    ...new Set(todosRecursos.map((r) => r.setor)),
  ];

  const recursos = filtrarRecursos(busca, tipo, setor);

  function limparFiltros() {
    setBusca("");
    setTipo("");
    setSetor("");
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-xl font-bold">
        Catálogo de recursos
      </h2>

      <p className="mb-6 mt-1 text-sm text-slate-500">
        Pesquise espaços e equipamentos cadastrados.
      </p>

      {/* Pesquisa e filtros */}
      <div className="mb-6 grid gap-4 md:grid-cols-3">
        <div>
          <label
            htmlFor="busca"
            className="mb-2 block text-sm font-medium"
          >
            Pesquisar recurso
          </label>

          <input
            id="busca"
            type="text"
            placeholder="Digite o nome do recurso..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500"
          />
        </div>

        <div>
          <label
            htmlFor="tipo"
            className="mb-2 block text-sm font-medium"
          >
            Tipo de recurso
          </label>

          <select
            id="tipo"
            value={tipo}
            onChange={(e) => setTipo(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm"
          >
            <option value="">Todos os tipos</option>

            {tipos.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="setor"
            className="mb-2 block text-sm font-medium"
          >
            Setor responsável
          </label>

          <select
            id="setor"
            value={setor}
            onChange={(e) => setSetor(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm"
          >
            <option value="">Todos os setores</option>

            {setores.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Contagem dos resultados */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-500">
          {recursos.length} de {todosRecursos.length} recursos encontrados
        </p>

        <button
          type="button"
          onClick={limparFiltros}
          className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-100"
        >
          Limpar filtros
        </button>
      </div>

      {/* Lista de recursos */}
      <div className="space-y-4">
        {recursos.map((recurso) => (
          <article
            key={recurso.id}
            className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 p-4 hover:border-blue-300"
          >
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-xl font-bold text-blue-600">
                {recurso.tipo.charAt(0)}
              </div>

              <div>
                <h3 className="font-semibold">
                  {recurso.nome}
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  {recurso.tipo} · {recurso.setor}
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  {recurso.capacidade}
                </p>
              </div>
            </div>

            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                recurso.disponivel
                  ? "bg-green-100 text-green-700"
                  : "bg-red-100 text-red-700"
              }`}
            >
              {recurso.disponivel
                ? "Disponível"
                : "Indisponível"}
            </span>
          </article>
        ))}

        {recursos.length === 0 && (
          <div className="rounded-lg border border-dashed border-slate-300 p-10 text-center">
            <h3 className="font-semibold">
              Nenhum recurso encontrado
            </h3>

            <p className="mt-2 text-sm text-slate-500">
              Tente pesquisar outro nome ou alterar os filtros.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}