import express from "express";

import { log, middlewareDeCorrelacao } from "./observabilidade";
import { verificarBanco } from "./database";
import {
  listarRecursosDoBanco,
  buscarRecursoDoBancoPorId,
} from "./catalogo.repository";
import {
  criarBloqueio,
  liberarBloqueio,
  buscarBloqueioPorSaga,
  listarBloqueiosAtivosDoRecurso,
} from "./bloqueio.repository";

const app = express();
const porta = Number(process.env.PORT ?? 3001);

app.use(express.json());
app.use(middlewareDeCorrelacao);

function uuidValido(valor: unknown): valor is string {
  return (
    typeof valor === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      valor
    )
  );
}

function idValido(valor: unknown): valor is number {
  return (
    typeof valor === "number" &&
    Number.isSafeInteger(valor) &&
    valor > 0 &&
    valor <= 2147483647
  );
}

function dataValida(valor: unknown): valor is string {
  return (
    typeof valor === "string" &&
    valor.trim().length > 0 &&
    Number.isFinite(Date.parse(valor))
  );
}

app.get("/health", async (_req, res) => {
  const bancoOnline = await verificarBanco();

  res.status(bancoOnline ? 200 : 503).json({
    servico: "catalogo",
    status: bancoOnline ? "online" : "degradado",
    banco: bancoOnline ? "conectado" : "desconectado",
  });
});

app.get("/recursos", async (_req, res) => {
  try {
    const recursos = await listarRecursosDoBanco();
    res.json(recursos);
  } catch (erro) {
    log.erro("Erro ao consultar recursos", erro);

    res.status(500).json({
      erro: "Não foi possível consultar os recursos.",
    });
  }
});

app.get("/recursos/:id", async (req, res) => {
  const id = Number(req.params.id);

  if (!idValido(id)) {
    res.status(400).json({
      erro: "ID de recurso inválido.",
    });
    return;
  }

  try {
    const recurso = await buscarRecursoDoBancoPorId(id);

    if (!recurso) {
      res.status(404).json({
        erro: "Recurso não encontrado.",
      });
      return;
    }

    res.json(recurso);
  } catch (erro) {
    log.erro("Erro ao buscar recurso", erro);

    res.status(500).json({
      erro: "Não foi possível consultar o recurso.",
    });
  }
});

app.get("/recursos/:id/bloqueios", async (req, res) => {
  const id = Number(req.params.id);

  if (!idValido(id)) {
    res.status(400).json({
      erro: "ID de recurso inválido.",
    });
    return;
  }

  try {
    res.json(await listarBloqueiosAtivosDoRecurso(id));
  } catch (erro) {
    log.erro("Erro ao listar bloqueios", erro);

    res.status(500).json({
      erro: "Não foi possível consultar os bloqueios.",
    });
  }
});

app.post("/bloqueios", async (req, res) => {
  const {
    sagaId,
    reservaId,
    recursoId,
    inicio,
    fim,
  } = req.body ?? {};

  if (
    !uuidValido(sagaId) ||
    !idValido(reservaId) ||
    !idValido(recursoId) ||
    !dataValida(inicio) ||
    !dataValida(fim)
  ) {
    res.status(400).json({
      erro: "Dados do bloqueio inválidos.",
    });
    return;
  }

  if (new Date(fim).getTime() <= new Date(inicio).getTime()) {
    res.status(400).json({
      erro: "O horário final deve ser posterior ao inicial.",
    });
    return;
  }

  try {
    const bloqueio = await criarBloqueio({
      sagaId,
      reservaId,
      recursoId,
      inicio: new Date(inicio).toISOString(),
      fim: new Date(fim).toISOString(),
    });

    res.status(200).json(bloqueio);
  } catch (erro) {
    const mensagem =
      erro instanceof Error ? erro.message : "";

    if (mensagem === "Recurso não encontrado.") {
      res.status(404).json({
        erro: mensagem,
      });
      return;
    }

    const errosDeConflito = [
      "Recurso indisponível.",
      "Já existe um bloqueio ativo neste período.",
      "Identificador da SAGA associado a outro bloqueio.",
      "O bloqueio desta SAGA já foi liberado.",
    ];

    if (errosDeConflito.includes(mensagem)) {
      res.status(409).json({
        erro: mensagem,
      });
      return;
    }

    log.erro("Erro ao criar bloqueio", erro);

    res.status(500).json({
      erro: "Não foi possível bloquear o recurso.",
    });
  }
});

app.get("/bloqueios/:sagaId", async (req, res) => {
  const { sagaId } = req.params;

  if (!uuidValido(sagaId)) {
    res.status(400).json({
      erro: "Identificador da SAGA inválido.",
    });
    return;
  }

  try {
    const bloqueio = await buscarBloqueioPorSaga(sagaId);

    if (!bloqueio) {
      res.status(404).json({
        erro: "Bloqueio não encontrado.",
      });
      return;
    }

    res.json(bloqueio);
  } catch (erro) {
    log.erro("Erro ao consultar bloqueio", erro);

    res.status(500).json({
      erro: "Não foi possível consultar o bloqueio.",
    });
  }
});

app.delete("/bloqueios/:sagaId", async (req, res) => {
  const { sagaId } = req.params;

  if (!uuidValido(sagaId)) {
    res.status(400).json({
      erro: "Identificador da SAGA inválido.",
    });
    return;
  }

  try {
    const liberado = await liberarBloqueio(sagaId);

    res.status(200).json({
      sucesso: true,
      sagaId,
      bloqueioEncontrado: liberado,
    });
  } catch (erro) {
    log.erro("Erro ao liberar bloqueio", erro);

    res.status(500).json({
      erro: "Não foi possível liberar o bloqueio.",
    });
  }
});

app.listen(porta, process.env.HOST ?? "127.0.0.1", () => {
  log.info(`Serviço de Catálogo executando na porta ${porta}`);
});
