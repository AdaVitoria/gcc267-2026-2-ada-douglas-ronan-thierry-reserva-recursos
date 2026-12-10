"use client";

import { useEffect, useState } from "react";

import type { Painel } from "../modules/consulta/painel";

const INTERVALO_ATUALIZACAO_MS = 5000;

interface Props {
  onPainel?: (painel: Painel | null) => void;
}

/**
 * Painel lido do read model (CQRS). Os dados chegam por eventos, então
 * podem levar alguns segundos para refletir a última ação.
 */
export default function PainelReservas({ onPainel }: Props) {
  const [painel, setPainel] = useState<Painel | null>(null);
  const [indisponivel, setIndisponivel] = useState(false);

  useEffect(() => {
    let ativo = true;

    async function carregar() {
      try {
        const resposta = await fetch("/api/painel", { cache: "no-store" });
        if (!resposta.ok) throw new Error();
        const dados = (await resposta.json()) as Painel;
        if (ativo) {
          setPainel(dados);
          setIndisponivel(false);
          onPainel?.(dados);
        }
      } catch {
        if (ativo) {
          setIndisponivel(true);
          onPainel?.(null);
        }
      }
    }

    void carregar();
    const timer = setInterval(carregar, INTERVALO_ATUALIZACAO_MS);

    return () => {
      ativo = false;
      clearInterval(timer);
    };
  }, [onPainel]);

  return (
    <section className="mb-8 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-lg font-semibold">Reservas por setor</h3>
        <p className="text-xs text-slate-500">
          Read model (CQRS) atualizado por eventos
          {painel?.atualizadoEm &&
            ` · ${new Date(painel.atualizadoEm).toLocaleTimeString("pt-BR")}`}
        </p>
      </div>

      {indisponivel && (
        <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          O serviço de Consulta está indisponível. O restante do sistema continua funcionando.
        </p>
      )}

      {painel && painel.porSetor.length === 0 && (
        <p className="text-sm text-slate-500">Nenhuma reserva registrada ainda.</p>
      )}

      {painel && painel.porSetor.length > 0 && (
        <div className="grid gap-6 md:grid-cols-2">
          <table className="w-full text-left text-sm">
            <thead className="text-slate-500">
              <tr>
                <th className="py-1 font-medium">Setor</th>
                <th className="py-1 text-right font-medium">Pendentes</th>
                <th className="py-1 text-right font-medium">Confirmadas</th>
                <th className="py-1 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody>
              {painel.porSetor.map((linha) => (
                <tr key={linha.setor} className="border-t border-slate-100">
                  <td className="py-1">{linha.setor}</td>
                  <td className="py-1 text-right tabular-nums">{linha.pendentes}</td>
                  <td className="py-1 text-right tabular-nums">{linha.confirmadas}</td>
                  <td className="py-1 text-right tabular-nums">{linha.total}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div>
            <p className="mb-1 text-sm font-medium text-slate-500">Recursos mais reservados</p>
            {painel.recursosMaisReservados.length === 0 ? (
              <p className="text-sm text-slate-500">Nenhuma reserva confirmada.</p>
            ) : (
              <ol className="space-y-1 text-sm">
                {painel.recursosMaisReservados.map((recurso) => (
                  <li key={recurso.recursoId} className="flex justify-between">
                    <span>{recurso.nome}</span>
                    <span className="tabular-nums text-slate-600">{recurso.confirmadas}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
