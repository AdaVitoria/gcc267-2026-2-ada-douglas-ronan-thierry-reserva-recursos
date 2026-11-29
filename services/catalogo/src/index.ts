import express from "express";
import { verificarBanco } from "./database";
import {
  listarRecursosDoBanco,
  buscarRecursoDoBancoPorId,
} from "./catalogo.repository";

const app = express();
const porta = Number(process.env.PORT ?? 3001);

app.use(express.json());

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
    console.error("Erro ao consultar recursos:", erro);

    res.status(500).json({
      erro: "Não foi possível consultar os recursos.",
    });
  }
});

app.get("/recursos/:id", async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647) {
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
    console.error("Erro ao buscar recurso:", erro);

    res.status(500).json({
      erro: "Não foi possível consultar o recurso.",
    });
  }
});

app.listen(porta, process.env.HOST ?? "127.0.0.1", () => {
  console.log(
    `Serviço de Catálogo executando na porta ${porta}`
  );
});
