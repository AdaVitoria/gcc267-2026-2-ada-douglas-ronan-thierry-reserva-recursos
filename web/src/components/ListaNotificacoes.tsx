"use client";

import { useEffect, useState } from "react";
import type { Notificacao } from "../modules/notificacao/notificacao";

export default function ListaNotificacoes() {
  const [itens, setItens] = useState<Notificacao[]>([]);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(true);
  useEffect(() => {
    let ativo = true;
    async function carregar() {
      try {
        const resposta = await fetch("/api/notificacoes", { cache: "no-store" });
        const dados = await resposta.json();
        if (!resposta.ok || !Array.isArray(dados)) throw new Error(dados.erro || "Erro ao carregar notificações.");
        if (ativo) setItens(dados);
      } catch (e) {
        if (ativo) setErro(e instanceof Error ? e.message : "Erro ao carregar notificações.");
      } finally { if (ativo) setCarregando(false); }
    }
    void carregar();
    return () => { ativo = false; };
  }, []);

  async function ler(id: number) {
    setErro("");
    try {
      const resposta = await fetch("/api/notificacoes", {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id })
      });
      if (!resposta.ok) throw new Error("Não foi possível marcar como lida.");
      setItens(anteriores => anteriores.map(n => n.id === id ? { ...n, lida: true } : n));
    } catch (e) { setErro(e instanceof Error ? e.message : "Erro ao atualizar."); }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-xl font-bold">Notificações</h2>
      <p className="mb-6 mt-1 text-sm text-slate-500">Acompanhe as atualizações das reservas.</p>
      {erro && <p role="alert" className="mb-4 text-red-700">{erro}</p>}
      {carregando && <p>Carregando notificações...</p>}
      {!carregando && !erro && itens.length === 0 && <p>Nenhuma notificação registrada.</p>}
      <div className="space-y-4">
        {itens.map(n => (
          <article key={n.id} className={`rounded-lg border p-4 ${n.lida ? "border-slate-200" : "border-blue-200 bg-blue-50"}`}>
            <p className="font-semibold">{n.mensagem}</p>
            <p className="mt-2 text-sm text-slate-500">Reserva #{n.reservaId} · {new Date(n.criadaEm).toLocaleString("pt-BR")}</p>
            {n.lida ? <p className="mt-2 text-sm text-slate-500">Lida</p> : <button type="button" onClick={() => void ler(n.id)} className="mt-3 rounded-lg bg-blue-600 px-4 py-2 text-sm text-white">Marcar como lida</button>}
          </article>
        ))}
      </div>
    </section>
  );
}
