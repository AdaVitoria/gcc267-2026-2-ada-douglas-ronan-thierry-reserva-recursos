import express from "express";

import { log, middlewareDeCorrelacao } from "./observabilidade";

import { verificarBanco } from "./database";
import { iniciarConsumidor } from "./consumidor";
import { listarReservas, obterPainel } from "./consulta.repository";
import type { StatusReserva } from "./evento";

const app = express();
const porta = Number(process.env.PORT ?? 3003);

const STATUS: StatusReserva[] = [
  "PENDENTE",
  "CONFIRMADA",
  "RECUSADA",
  "CANCELADA",
];

app.use(express.json());
app.use(middlewareDeCorrelacao);

app.get("/health", async (_req, res) => {
  const bancoOnline = await verificarBanco();

  res.status(bancoOnline ? 200 : 503).json({
    servico: "consulta",
    status: bancoOnline ? "online" : "degradado",
    banco: bancoOnline ? "conectado" : "desconectado",
  });
});

app.get("/painel", async (_req, res) => {
  try {
    res.json(await obterPainel());
  } catch (erro) {
    log.erro("Erro ao montar o painel", erro);

    res.status(500).json({
      erro: "Não foi possível montar o painel.",
    });
  }
});

app.get("/reservas", async (req, res) => {
  const { status, setor, recursoId } = req.query;

  if (
    status !== undefined &&
    !STATUS.includes(status as StatusReserva)
  ) {
    res.status(400).json({ erro: "Status inválido." });
    return;
  }

  const recurso =
    recursoId === undefined ? undefined : Number(recursoId);

  if (
    recurso !== undefined &&
    (!Number.isSafeInteger(recurso) || recurso <= 0)
  ) {
    res.status(400).json({ erro: "ID de recurso inválido." });
    return;
  }

  try {
    res.json(
      await listarReservas({
        status: status as StatusReserva | undefined,
        setor: typeof setor === "string" ? setor : undefined,
        recursoId: recurso,
      })
    );
  } catch (erro) {
    log.erro("Erro ao listar reservas", erro);

    res.status(500).json({
      erro: "Não foi possível listar as reservas.",
    });
  }
});

app.listen(porta, process.env.HOST ?? "127.0.0.1", () => {
  log.info(`Serviço de Consulta executando na porta ${porta}`);

  void iniciarConsumidor().catch((erro) => {
    log.erro("Falha inesperada no consumidor RabbitMQ", erro);
  });
});
