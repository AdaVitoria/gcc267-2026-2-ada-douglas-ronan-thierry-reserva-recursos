import { describe, it, expect, vi, beforeEach } from "vitest";

import { obterCorrelationId } from "./correlacao";
import { comCorrelacao } from "./rota";

describe("Correlation-id nas rotas", () => {
  let linhas: string[];

  beforeEach(() => {
    linhas = [];
    vi.spyOn(console, "log").mockImplementation((linha: string) => {
      linhas.push(linha);
    });
  });

  it("reaproveita o id recebido e o devolve na resposta", async () => {
    let visto: string | undefined;

    const rota = comCorrelacao(async () => {
      visto = obterCorrelationId();
      return new Response("ok");
    });

    const resposta = await rota(
      new Request("http://web/api/reservas", {
        headers: { "x-correlation-id": "abc-123" },
      })
    );

    expect(visto).toBe("abc-123");
    expect(resposta.headers.get("x-correlation-id")).toBe("abc-123");
  });

  it("gera um id quando a requisição não traz nenhum", async () => {
    const rota = comCorrelacao(async () => new Response("ok"));

    const resposta = await rota(new Request("http://web/api/reservas"));

    expect(resposta.headers.get("x-correlation-id")).toMatch(
      /^[0-9a-f-]{36}$/
    );
  });

  it("ignora ids com formato inválido", async () => {
    const rota = comCorrelacao(async () => new Response("ok"));

    const resposta = await rota(
      new Request("http://web/api/reservas", {
        headers: { "x-correlation-id": "<script>" },
      })
    );

    expect(resposta.headers.get("x-correlation-id")).not.toBe("<script>");
  });

  it("registra a requisição em JSON com o correlation-id", async () => {
    const rota = comCorrelacao(async () => new Response("ok", { status: 201 }));

    await rota(
      new Request("http://web/api/reservas", {
        method: "POST",
        headers: { "x-correlation-id": "log-1" },
      })
    );

    const registro = JSON.parse(linhas.at(-1)!);

    expect(registro).toMatchObject({
      nivel: "info",
      servico: "web",
      correlationId: "log-1",
      metodo: "POST",
      caminho: "/api/reservas",
      status: 201,
    });
  });
});
