import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

describe("Chamadas resilientes entre serviços", () => {
  let http: typeof import("./http-resiliente");
  let circuito: typeof import("./circuit-breaker");
  let correlacao: typeof import("./correlacao");
  let fetchFalso: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    fetchFalso = vi.fn();
    vi.stubGlobal("fetch", fetchFalso);

    // Módulo novo a cada teste: os circuitos começam fechados.
    vi.resetModules();
    http = await import("./http-resiliente");
    circuito = await import("./circuit-breaker");
    correlacao = await import("./correlacao");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("repete uma consulta que falhou e devolve a resposta seguinte", async () => {
    fetchFalso
      .mockRejectedValueOnce(new Error("ECONNREFUSED"))
      .mockResolvedValue(new Response("[]", { status: 200 }));

    const resposta = await http.chamarServico("catalogo", "http://catalogo/recursos");

    expect(resposta.status).toBe(200);
    expect(fetchFalso).toHaveBeenCalledTimes(2);
  });

  it("não repete operações que não são idempotentes", async () => {
    fetchFalso.mockRejectedValue(new Error("ECONNREFUSED"));

    await expect(
      http.chamarServico("notificacao", "http://notificacao/x", { method: "POST" })
    ).rejects.toBeInstanceOf(http.ErroServicoIndisponivel);

    expect(fetchFalso).toHaveBeenCalledTimes(1);
  });

  it("abre o circuito e passa a falhar sem chamar o serviço", async () => {
    fetchFalso.mockResolvedValue(new Response("erro", { status: 503 }));

    for (let i = 0; i < 3; i++) {
      await expect(
        http.chamarServico("consulta", "http://consulta/painel", { method: "POST" })
      ).rejects.toBeInstanceOf(http.ErroServicoIndisponivel);
    }

    expect(http.estadosDosCircuitos().consulta).toBe("ABERTO");
    // Um circuito aberto não afeta os outros serviços.
    expect(http.estadosDosCircuitos().catalogo).toBe("FECHADO");

    fetchFalso.mockClear();

    await expect(
      http.chamarServico("consulta", "http://consulta/painel")
    ).rejects.toBeInstanceOf(circuito.ErroCircuitoAberto);

    expect(fetchFalso).not.toHaveBeenCalled();
  });

  it("respostas 4xx são de negócio e não contam como falha", async () => {
    fetchFalso.mockResolvedValue(new Response("{}", { status: 409 }));

    for (let i = 0; i < 5; i++) {
      const resposta = await http.chamarServico("catalogo", "http://catalogo/x", {
        method: "PUT",
      });
      expect(resposta.status).toBe(409);
    }

    expect(http.estadosDosCircuitos().catalogo).toBe("FECHADO");
  });

  it("propaga o correlation-id da requisição no cabeçalho", async () => {
    fetchFalso.mockResolvedValue(new Response("[]", { status: 200 }));

    await correlacao.executarComCorrelacao("req-123", () =>
      http.chamarServico("catalogo", "http://catalogo/recursos")
    );

    const [, init] = fetchFalso.mock.calls[0];
    expect(init.headers["x-correlation-id"]).toBe("req-123");
  });
});
