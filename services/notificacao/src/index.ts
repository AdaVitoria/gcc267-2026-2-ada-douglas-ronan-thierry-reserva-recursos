import express from "express";

import { log, middlewareDeCorrelacao } from "./observabilidade";
import { verificarBanco } from "./database";
import { iniciarConsumidor } from "./consumidor";

import {
  registrarNotificacao,
  listarNotificacoes,
  marcarComoLida,
} from "./notificacao.repository";

import type { TipoNotificacao } from "./notificacao";

const app = express();
const porta = Number(process.env.PORT ?? 3002);

app.use(express.json());
app.use(middlewareDeCorrelacao);

const tiposValidos: TipoNotificacao[] = [
  "SOLICITACAO",
  "APROVACAO",
  "REJEICAO",
  "CANCELAMENTO",
];

app.get("/health", async (_req, res) => {
  const bancoOnline = await verificarBanco();

  res.status(bancoOnline ? 200 : 503).json({
    servico: "notificacao",
    status: bancoOnline ? "online" : "degradado",
    banco: bancoOnline ? "conectado" : "desconectado",
  });
});

app.get("/notificacoes", async (_req, res) => {
  try {
    const notificacoes = await listarNotificacoes();

    res.json(notificacoes);
  } catch (erro) {
    log.erro("Erro ao listar notificações", erro);

    res.status(500).json({
      erro: "Não foi possível listar notificações.",
    });
  }
});

app.post("/notificacoes", async (req, res) => {
  const { reservaId, tipo, mensagem } = req.body ?? {};

  if (
    !Number.isInteger(reservaId) ||
    reservaId <= 0 ||
    reservaId > 2147483647 ||
    !tiposValidos.includes(tipo) ||
    typeof mensagem !== "string" ||
    mensagem.trim() === ""
  ) {
    res.status(400).json({
      erro: "Dados da notificação inválidos.",
    });
    return;
  }

  try {
    const notificacao = await registrarNotificacao(
      reservaId,
      tipo,
      mensagem.trim()
    );

    res.status(201).json(notificacao);
  } catch (erro) {
    log.erro("Erro ao registrar notificação", erro);

    res.status(500).json({
      erro: "Não foi possível registrar a notificação.",
    });
  }
});

app.patch("/notificacoes", async (req, res) => {
  const id = req.body?.id;

  if (
    !Number.isInteger(id) ||
    id <= 0 ||
    id > 2147483647
  ) {
    res.status(400).json({
      erro: "ID inválido.",
    });
    return;
  }

  try {
    const atualizada = await marcarComoLida(id);

    if (!atualizada) {
      res.status(404).json({
        erro: "Notificação não encontrada.",
      });
      return;
    }

    res.json({
      sucesso: true,
    });
  } catch (erro) {
    log.erro("Erro ao atualizar notificação", erro);

    res.status(500).json({
      erro: "Não foi possível atualizar a notificação.",
    });
  }
});

app.listen(
  porta,
  process.env.HOST ?? "127.0.0.1",
  () => {
    log.info(`Serviço de Notificação executando na porta ${porta}`);

    void iniciarConsumidor().catch((erro) => {
      log.erro("Falha inesperada no consumidor RabbitMQ", erro);
    });
  }
);
