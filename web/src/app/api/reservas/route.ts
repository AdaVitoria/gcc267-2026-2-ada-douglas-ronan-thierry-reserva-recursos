import { NextResponse } from "next/server";

import type { NovaReserva } from "../../../modules/reserva/reserva";

import {
  validarSolicitacao,
  existeConflito,
} from "../../../modules/reserva/reserva.service";

import {
  listarReservasDoBanco,
  criarReservaNoBanco,
} from "../../../modules/reserva/reserva.repository";

import {
  buscarRecursoDoServicoPorId,
  ErroCatalogo,
} from "../../../modules/catalogo/catalogo.client";

import {
  aprovarReservaComSaga,
  encerrarReservaComSaga,
} from "../../../modules/reserva/saga.orchestrator";

import { ErroCircuitoAberto } from "../../../infra/circuit-breaker";
import { ErroServicoIndisponivel } from "../../../infra/http-resiliente";
import { log } from "../../../infra/log";
import { comCorrelacao } from "../../../infra/rota";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = comCorrelacao(async () => {
  try {
    const reservas = await listarReservasDoBanco();

    return NextResponse.json(reservas);
  } catch (erro) {
    log.erro("Erro ao listar reservas", erro);

    return NextResponse.json(
      { erro: "Não foi possível listar as reservas." },
      { status: 500 }
    );
  }
});

export const POST = comCorrelacao(async (request: Request) => {
  let dados: NovaReserva;

  try {
    const corpo = await request.json();

    if (
      !corpo ||
      !Number.isInteger(corpo.recursoId) ||
      corpo.recursoId <= 0 ||
      corpo.recursoId > 2147483647 ||
      typeof corpo.solicitante !== "string" ||
      typeof corpo.finalidade !== "string" ||
      typeof corpo.inicio !== "string" ||
      typeof corpo.fim !== "string"
    ) {
      throw new Error("Dados da reserva inválidos.");
    }

    dados = {
      recursoId: corpo.recursoId,
      solicitante: corpo.solicitante,
      finalidade: corpo.finalidade,
      inicio: corpo.inicio,
      fim: corpo.fim,
    };

    validarSolicitacao(dados);

    if (dados.solicitante.trim().length > 150) {
      throw new Error(
        "O nome do solicitante deve ter até 150 caracteres."
      );
    }
  } catch (erro) {
    return NextResponse.json(
      {
        erro:
          erro instanceof Error
            ? erro.message
            : "Dados inválidos.",
      },
      { status: 400 }
    );
  }

  const consultaCatalogo = await buscarRecursoDoServicoPorId(
    dados.recursoId
  )
    .then((recurso) => ({
      sucesso: true as const,
      recurso,
    }))
    .catch((erro) => {
      log.erro("Erro ao consultar o Catálogo", erro);

      return {
        sucesso: false as const,
      };
    });

  if (!consultaCatalogo.sucesso) {
    return NextResponse.json(
      {
        erro: "Serviço de Catálogo temporariamente indisponível.",
      },
      { status: 503 }
    );
  }

  const recurso = consultaCatalogo.recurso;

  if (!recurso) {
    return NextResponse.json(
      { erro: "Recurso não encontrado." },
      { status: 404 }
    );
  }

  if (!recurso.disponivel) {
    return NextResponse.json(
      { erro: "Este recurso está indisponível." },
      { status: 409 }
    );
  }

  try {
    const reservas = await listarReservasDoBanco();

    if (existeConflito(dados, reservas)) {
      return NextResponse.json(
        {
          erro: "Já existe uma reserva confirmada neste período.",
        },
        { status: 409 }
      );
    }

    const reserva = await criarReservaNoBanco(dados, {
      id: recurso.id,
      nome: recurso.nome,
      tipo: recurso.tipo,
      setor: recurso.setor,
    });

    return NextResponse.json(reserva, { status: 201 });
  } catch (erro) {
    log.erro("Erro ao criar reserva", erro);

    return NextResponse.json(
      { erro: "Não foi possível criar a reserva." },
      { status: 500 }
    );
  }
});

export const PATCH = comCorrelacao(async (request: Request) => {
  let id: string;
  let status: "CONFIRMADA" | "RECUSADA" | "CANCELADA";

  try {
    const corpo = await request.json();

    if (
      !corpo ||
      typeof corpo.id !== "string" ||
      !/^[1-9]\d*$/.test(corpo.id) ||
      Number(corpo.id) > 2147483647
    ) {
      throw new Error("ID da reserva inválido.");
    }

    if (
      corpo.status !== "CONFIRMADA" &&
      corpo.status !== "RECUSADA" &&
      corpo.status !== "CANCELADA"
    ) {
      throw new Error("Status da reserva inválido.");
    }

    id = corpo.id;
    status = corpo.status;
  } catch (erro) {
    return NextResponse.json(
      {
        erro:
          erro instanceof Error
            ? erro.message
            : "Dados inválidos.",
      },
      { status: 400 }
    );
  }

  try {
    // Aprovar passa pela SAGA; recusar e cancelar liberam o bloqueio
    // no Catálogo, se houver.
    const reserva =
      status === "CONFIRMADA"
        ? await aprovarReservaComSaga(id)
        : await encerrarReservaComSaga(id, status);

    return NextResponse.json(reserva);
  } catch (erro) {
    // Catálogo fora do ar ou com o circuito aberto: a SAGA já
    // compensou (ou deixou a compensação para a recuperação automática).
    if (
      erro instanceof ErroServicoIndisponivel ||
      erro instanceof ErroCircuitoAberto
    ) {
      log.erro("Catálogo indisponível durante a SAGA", erro);

      return NextResponse.json(
        {
          erro: "O Catálogo não respondeu. A aprovação foi desfeita e a reserva continua pendente; tente novamente.",
        },
        { status: 503 }
      );
    }

    const mensagem =
      erro instanceof Error ? erro.message : "";

    if (erro instanceof ErroCatalogo) {
      if (erro.status === 404 || erro.status === 409) {
        return NextResponse.json(
          { erro: mensagem },
          { status: erro.status }
        );
      }

      return NextResponse.json(
        {
          erro: "Não foi possível concluir a operação no Catálogo.",
        },
        { status: 503 }
      );
    }

    if (mensagem === "Reserva não encontrada.") {
      return NextResponse.json(
        { erro: mensagem },
        { status: 404 }
      );
    }

    if (
      mensagem ===
        "Já existe uma reserva confirmada nesse período." ||
      mensagem ===
        "Somente reservas pendentes podem ser aprovadas ou rejeitadas." ||
      mensagem ===
        "Somente reservas pendentes podem ser aprovadas." ||
      mensagem ===
        "Somente reservas pendentes ou confirmadas podem ser canceladas." ||
      mensagem ===
        "Esta reserva está sendo processada. Tente novamente."
    ) {
      return NextResponse.json(
        { erro: mensagem },
        { status: 409 }
      );
    }

    log.erro("Erro ao atualizar reserva", erro);

    return NextResponse.json(
      { erro: "Não foi possível atualizar a reserva." },
      { status: 500 }
    );
  }
});
