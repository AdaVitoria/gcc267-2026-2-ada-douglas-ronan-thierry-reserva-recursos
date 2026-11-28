import CatalogoRecursos from "../components/CatalogoRecursos";
import { listarRecursos } from "../modules/catalogo/catalogo.service";

const menu = [
  "Visão geral",
  "Catálogo de recursos",
  "Minhas reservas",
  "Aprovações",
  "Notificações",
];

export default function Home() {
  const recursos = listarRecursos();

  const indicadores = [
    {
      titulo: "Recursos cadastrados",
      valor: recursos.length,
    },
    {
      titulo: "Recursos disponíveis",
      valor: recursos.filter((r) => r.disponivel).length,
    },
    {
      titulo: "Reservas pendentes",
      valor: 0,
    },
    {
      titulo: "Reservas confirmadas",
      valor: 0,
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
          {menu.map((item, index) => (
            <div
              key={item}
              className={`rounded-lg px-4 py-3 text-sm ${
                index === 0
                  ? "bg-blue-600 font-semibold text-white"
                  : "text-slate-300"
              }`}
            >
              {item}
            </div>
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
              Visão geral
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

          {/* Componente do catálogo */}
          <CatalogoRecursos />

          <footer className="mt-8 text-center text-xs text-slate-500">
            Reserva+ — Projeto Integrador I — GCC267
          </footer>
        </div>
      </main>
    </div>
  );
}