"use client";

import { useState } from "react";
import {
  listarRecursos,
  filtrarRecursos,
} from "../modules/catalogo/catalogo.service";
import type { Recurso } from "../modules/catalogo/recurso";
import type {
  NovaReserva,
  Reserva,
} from "../modules/reserva/reserva";
import {
  validarSolicitacao,
  existeConflito,
} from "../modules/reserva/reserva.service";
import FormularioReserva from "./FormularioReserva";

export default function CatalogoRecursos() {
  const [busca, setBusca] = useState("");
  const [tipo, setTipo] = useState("");
  const [setor, setSetor] = useState("");

  const [recursoSelecionado, setRecursoSelecionado] =
    useState<Recurso | null>(null);

  const [reservas, setReservas] = useState<Reserva[]>([]);
  const [mensagem, setMensagem] = useState("");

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

  function abrirFormulario(recurso: Recurso) {
    setMensagem("");
    setRecursoSelecionado(recurso);
  }

  function registrarReserva(dados: NovaReserva) {
    validarSolicitacao(dados);

    const recurso = todosRecursos.find(
      (r) => r.id === dados.recursoId
    );

    if (!recurso || !recurso.disponivel) {
      throw new Error("Este recurso está indisponível.");
    }

    if (existeConflito(dados, reservas)) {
      throw new Error(
        "Já existe uma reserva confirmada nesse período."
      );
    }

    const novaReserva: Reserva = {
      ...dados,
      id: crypto.randomUUID(),
      status: "PENDENTE",
      criadaEm: new Date().toISOString(),
    };

    setReservas((anteriores) => [
      ...anteriores,
      novaReserva,
    ]);

    setRecursoSelecionado(null);

    setMensagem(
      "Solicitação registrada com sucesso! Aguarde a aprovação."
    );
  }

  if (recursoSelecionado) {
    return (
      <FormularioReserva
        recurso={recursoSelecionado}
        onCancelar={() => setRecursoSelecionado(null)}
        onSolicitar={registrarReserva}
      />
    );
  }

  return (
    <div className="space-y-8">
      {mensagem && (
        <div
          role="status"
          className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm font-medium text-green-700"
        >
          {mensagem}
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-xl font-bold">
          Catálogo de recursos
        </h2>

        <p className="mb-6 mt-1 text-sm text-slate-500">
          Pesquise espaços e equipamentos cadastrados.
        </p>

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

              <div className="flex flex-wrap items-center gap-3">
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

                <button
                  type="button"
                  disabled={!recurso.disponivel}
                  onClick={() => abrirFormulario(recurso)}
                  className="cursor-pointer rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                >
                  Solicitar reserva
                </button>
              </div>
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

      {/* Solicitações registradas */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-xl font-bold">
          Minhas reservas
        </h2>

        <p className="mb-6 mt-1 text-sm text-slate-500">
          Acompanhe suas solicitações de reserva.
        </p>

        {reservas.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
            Nenhuma reserva registrada.
          </div>
        ) : (
          <div className="space-y-4">
            {reservas.map((reserva) => {
              const recurso = todosRecursos.find(
                (r) => r.id === reserva.recursoId
              );

              return (
                <article
                  key={reserva.id}
                  className="rounded-lg border border-slate-200 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-semibold">
                      {recurso?.nome ?? "Recurso"}
                    </h3>

                    <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700">
                      {reserva.status}
                    </span>
                  </div>

                  <div className="mt-3 space-y-1 text-sm text-slate-600">
                    <p>
                      Solicitante: {reserva.solicitante}
                    </p>

                    <p>
                      Finalidade: {reserva.finalidade}
                    </p>

                    <p>
                      Início:{" "}
                      {new Date(reserva.inicio).toLocaleString("pt-BR")}
                    </p>

                    <p>
                      Fim:{" "}
                      {new Date(reserva.fim).toLocaleString("pt-BR")}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}