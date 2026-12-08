"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import type { Recurso } from "../modules/catalogo/recurso";
import type { NovaReserva } from "../modules/reserva/reserva";
import { validarSolicitacao } from "../modules/reserva/reserva.service";

interface Props {
  recurso: Recurso;
  onCancelar: () => void;
  onSolicitar: (dados: NovaReserva) => Promise<void>;
}

const horas = Array.from({ length: 24 }, (_, i) =>
  `${String(i).padStart(2, "0")}:00`
);

export default function FormularioReserva({
  recurso,
  onCancelar,
  onSolicitar,
}: Props) {
  const [solicitante, setSolicitante] = useState("");
  const [finalidade, setFinalidade] = useState("");
  const [dataInicio, setDataInicio] = useState("");
  const [horaInicio, setHoraInicio] = useState("");
  const [dataFim, setDataFim] = useState("");
  const [horaFim, setHoraFim] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviarSolicitacao(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setErro("");

    const dados: NovaReserva = {
      recursoId: recurso.id,
      solicitante: solicitante.trim(),
      finalidade: finalidade.trim(),
      inicio:
        dataInicio && horaInicio
          ? `${dataInicio}T${horaInicio}`
          : "",
      fim:
        dataFim && horaFim
          ? `${dataFim}T${horaFim}`
          : "",
    };

    try {
      validarSolicitacao(dados);
      await onSolicitar({ ...dados, inicio: new Date(dados.inicio).toISOString(), fim: new Date(dados.fim).toISOString() });
    } catch (error) {
      setErro(
        error instanceof Error
          ? error.message
          : "Não foi possível solicitar a reserva."
      );
    } finally {
      setEnviando(false);
    }
  }

  const estiloCampo =
    "w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500";

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-xl font-bold">
        Nova solicitação de reserva
      </h2>

      <p className="mt-1 text-sm text-slate-500">
        Preencha os dados para solicitar a utilização do recurso.
      </p>

      <div className="mb-6 mt-4 rounded-lg bg-blue-50 p-4">
        <p className="text-xs font-semibold text-blue-700">
          RECURSO SELECIONADO
        </p>

        <h3 className="mt-1 font-semibold">
          {recurso.nome}
        </h3>

        <p className="mt-1 text-sm text-slate-500">
          {recurso.tipo} · {recurso.setor}
        </p>
      </div>

      <form
        onSubmit={enviarSolicitacao}
        className="space-y-5"
      >
        <div>
          <label
            htmlFor="solicitante"
            className="mb-2 block text-sm font-medium"
          >
            Nome do solicitante
          </label>

          <input
            id="solicitante"
            type="text"
            required
            value={solicitante}
            onChange={(e) => setSolicitante(e.target.value)}
            placeholder="Digite seu nome completo"
            className={estiloCampo}
          />
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label
              htmlFor="dataInicio"
              className="mb-2 block text-sm font-medium"
            >
              Data inicial
            </label>

            <input
              id="dataInicio"
              type="date"
              required
              value={dataInicio}
              onChange={(e) => setDataInicio(e.target.value)}
              className={estiloCampo}
            />
          </div>

          <div>
            <label
              htmlFor="horaInicio"
              className="mb-2 block text-sm font-medium"
            >
              Horário inicial
            </label>

            <select
              id="horaInicio"
              required
              value={horaInicio}
              onChange={(e) => setHoraInicio(e.target.value)}
              className={estiloCampo}
            >
              <option value="">
                Selecione o horário
              </option>

              {horas.map((hora) => (
                <option key={hora} value={hora}>
                  {hora}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="dataFim"
              className="mb-2 block text-sm font-medium"
            >
              Data final
            </label>

            <input
              id="dataFim"
              type="date"
              required
              min={dataInicio || undefined}
              value={dataFim}
              onChange={(e) => setDataFim(e.target.value)}
              className={estiloCampo}
            />
          </div>

          <div>
            <label
              htmlFor="horaFim"
              className="mb-2 block text-sm font-medium"
            >
              Horário final
            </label>

            <select
              id="horaFim"
              required
              value={horaFim}
              onChange={(e) => setHoraFim(e.target.value)}
              className={estiloCampo}
            >
              <option value="">
                Selecione o horário
              </option>

              {horas.map((hora) => (
                <option key={hora} value={hora}>
                  {hora}
                </option>
              ))}
            </select>
          </div>
        </div>

        <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
          As reservas devem ser realizadas em horários inteiros,
          com intervalos mínimos de uma hora.
        </p>

        <div>
          <label
            htmlFor="finalidade"
            className="mb-2 block text-sm font-medium"
          >
            Finalidade da reserva
          </label>

          <textarea
            id="finalidade"
            required
            rows={4}
            value={finalidade}
            onChange={(e) => setFinalidade(e.target.value)}
            placeholder="Descreva o motivo da utilização do recurso..."
            className={estiloCampo}
          />
        </div>

        {erro && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            {erro}
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={onCancelar}
            disabled={enviando}
            className="cursor-pointer rounded-lg border border-slate-300 px-5 py-3 text-sm font-medium hover:bg-slate-100"
          >
            Cancelar
          </button>

          <button
            type="submit"
            disabled={enviando}
            className="cursor-pointer rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
          >
            {enviando ? "Enviando..." : "Enviar solicitação"}
          </button>
        </div>
      </form>
    </section>
  );
}