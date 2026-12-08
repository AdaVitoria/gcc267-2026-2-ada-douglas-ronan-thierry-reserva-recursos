"use client";

import { useCallback, useEffect, useState } from "react";
import type { Recurso } from "../modules/catalogo/recurso";
import CatalogoRecursos from "../components/CatalogoRecursos";
import PainelReservas from "../components/PainelReservas";
import type { Painel } from "../modules/consulta/painel";


const menu = [
  "Visão geral",
  "Catálogo de recursos",
  "Minhas reservas",
  "Aprovações",
  "Notificações",
];

export default function Home() {
  const [secao, setSecao] = useState("Visão geral");
  const [recursos, setRecursos] = useState<Recurso[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [catalogoDegradadoDesde, setCatalogoDegradadoDesde] = useState<string | null>(null);
  const [pendentes, setPendentes] = useState(0);
  const [confirmadas, setConfirmadas] = useState(0);
  const [painel, setPainel] = useState<Painel | null>(null);
  const receberPainel = useCallback((dados: Painel | null) => setPainel(dados), []);

  useEffect(() => {
    const controller = new AbortController();
    async function carregar() {
      try {
        const resposta = await fetch("/api/recursos", {
          cache: "no-store", signal: controller.signal,
        });
        if (!resposta.ok) throw new Error("Falha ao consultar recursos.");
        const dados = await resposta.json();
        if (!Array.isArray(dados)) throw new Error("Resposta inválida.");
        if (!controller.signal.aborted) {
          setRecursos(dados);
          // O BFF marca a resposta quando o Catálogo está fora e a lista é a última cópia.
          setCatalogoDegradadoDesde(resposta.headers.get("x-reservamais-degradado"));
        }
      } catch {
        if (!controller.signal.aborted) setErro("Não foi possível carregar os recursos. Verifique o banco de dados e recarregue a página.");
      } finally {
        if (!controller.signal.aborted) setCarregando(false);
      }
    }
    void carregar();
    return () => controller.abort();
  }, []);

  const indicadores = [
    {
      titulo: "Recursos cadastrados",
      valor: carregando || erro ? "—" : recursos.length,
    },
    {
      titulo: "Recursos disponíveis",
      valor: carregando || erro ? "—" : recursos.filter((r) => r.disponivel).length,
    },
    // Vêm do read model quando o serviço de Consulta está no ar;
    // senão, da lista de reservas carregada na tela.
    {
      titulo: "Reservas pendentes",
      valor: painel ? painel.totais.pendentes : pendentes,
    },
    {
      titulo: "Reservas confirmadas",
      valor: painel ? painel.totais.confirmadas : confirmadas,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-100 md:flex">
      {/* Menu lateral */}
      <aside className="bg-slate-900 p-6 text-white md:min-h-screen md:w-64 md:shrink-0">
        <div className="mb-10">
          <h1 className="text-3xl font-bold">
            Reserva<span className="text-blue-400">+</span>
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            Gestão de recursos institucionais
          </p>
        </div>

        <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-slate-400">
          Menu principal
        </p>

        <nav className="space-y-2">
          {menu.map((item) => (
            <button
              type="button"
              onClick={() => setSecao(item)}
              aria-current={secao === item ? "page" : undefined}
              key={item}
              className={`w-full cursor-pointer rounded-lg px-4 py-3 text-left text-sm ${
                secao === item
                  ? "bg-blue-600 font-semibold text-white"
                  : "text-slate-300"
              }`}
            >
              {item}
            </button>
          ))}
        </nav>

        <div className="mt-12 border-t border-slate-700 pt-6">
          <p className="text-xs text-slate-400">
            Projeto Integrador I
          </p>

          <p className="mt-1 text-sm">
            GCC267 — 2026/2
          </p>
        </div>
      </aside>

      {/* Conteúdo principal */}
      <main className="min-w-0 flex-1">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-5">
          <div>
            <p className="text-sm text-slate-500">
              Sistema de Reserva de Recursos
            </p>

            <h2 className="text-xl font-semibold">
              {secao}
            </h2>
          </div>

          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-700">
            U
          </div>
        </header>

        <div className="p-6 lg:p-8">
          <section className="mb-8">
            <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-700">
              Ambiente de demonstração
            </span>

            <h2 className="mt-4 text-3xl font-bold tracking-tight">
              Bem-vindo ao Reserva+
            </h2>

            <p className="mt-2 text-slate-500">
              Consulte espaços e equipamentos e gerencie
              suas reservas em um único lugar.
            </p>
          </section>

          {/* Indicadores */}
          <section className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {indicadores.map((indicador) => (
              <article
                key={indicador.titulo}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <p className="text-sm text-slate-500">
                  {indicador.titulo}
                </p>

                <p className="mt-3 text-3xl font-bold text-blue-700">
                  {indicador.valor}
                </p>
              </article>
            ))}
          </section>

          {catalogoDegradadoDesde && (
            <p role="status" className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              O Catálogo está indisponível. Exibindo a lista de recursos de{" "}
              {new Date(catalogoDegradadoDesde).toLocaleTimeString("pt-BR")}. Novas reservas e aprovações voltam a funcionar quando ele retornar.
            </p>
          )}

          {secao === "Visão geral" && <PainelReservas onPainel={receberPainel} />}

          {/* Componente do catálogo */}
          {carregando ? (
            <p role="status" className="rounded-xl bg-white p-6 text-slate-600">Carregando recursos...</p>
          ) : erro ? (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-6 text-red-700">
              <p>{erro}</p>
              <button type="button" className="mt-3 rounded-lg bg-red-700 px-4 py-2 text-white" onClick={() => window.location.reload()}>Tentar novamente</button>
            </div>
          ) : (
            <CatalogoRecursos secao={secao} todosRecursos={recursos} onReservasChange={(reservas) => {
              setPendentes(reservas.filter((r) => r.status === "PENDENTE").length);
              setConfirmadas(reservas.filter((r) => r.status === "CONFIRMADA").length);
            }} />
          )}

          <footer className="mt-8 text-center text-xs text-slate-500">
            Reserva+ — Projeto Integrador I — GCC267
          </footer>
        </div>
      </main>
    </div>
  );
}