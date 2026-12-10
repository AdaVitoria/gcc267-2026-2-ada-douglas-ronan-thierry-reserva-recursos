import { describe, it, expect, vi, beforeEach } from "vitest";

import { CircuitBreaker, ErroCircuitoAberto } from "./circuit-breaker";

describe("Circuit breaker", () => {
  let agora: number;
  let circuito: CircuitBreaker;

  const falhar = () => Promise.reject(new Error("dependência fora"));
  const funcionar = () => Promise.resolve("ok");

  beforeEach(() => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    agora = 0;
    circuito = new CircuitBreaker("teste", {
      limiteFalhas: 3,
      tempoAbertoMs: 10_000,
      agora: () => agora,
    });
  });

  it("começa fechado e deixa as chamadas passarem", async () => {
    expect(circuito.estado).toBe("FECHADO");
    await expect(circuito.executar(funcionar)).resolves.toBe("ok");
  });

  it("abre depois de atingir o limite de falhas seguidas", async () => {
    for (let i = 0; i < 3; i++) {
      await expect(circuito.executar(falhar)).rejects.toThrow("dependência fora");
    }

    expect(circuito.estado).toBe("ABERTO");
  });

  it("um sucesso zera a contagem de falhas", async () => {
    await circuito.executar(falhar).catch(() => {});
    await circuito.executar(falhar).catch(() => {});
    await circuito.executar(funcionar);
    await circuito.executar(falhar).catch(() => {});

    expect(circuito.estado).toBe("FECHADO");
  });

  it("aberto, falha na hora sem chamar a dependência", async () => {
    for (let i = 0; i < 3; i++) {
      await circuito.executar(falhar).catch(() => {});
    }

    const chamada = vi.fn(funcionar);

    await expect(circuito.executar(chamada)).rejects.toBeInstanceOf(
      ErroCircuitoAberto
    );
    expect(chamada).not.toHaveBeenCalled();
  });

  it("passado o tempo de espera, deixa uma chamada de teste e fecha se ela funcionar", async () => {
    for (let i = 0; i < 3; i++) {
      await circuito.executar(falhar).catch(() => {});
    }

    agora = 10_000;
    expect(circuito.estado).toBe("MEIO_ABERTO");

    await expect(circuito.executar(funcionar)).resolves.toBe("ok");
    expect(circuito.estado).toBe("FECHADO");
  });

  it("reabre se a chamada de teste falhar", async () => {
    for (let i = 0; i < 3; i++) {
      await circuito.executar(falhar).catch(() => {});
    }

    agora = 10_000;
    await circuito.executar(falhar).catch(() => {});

    expect(circuito.estado).toBe("ABERTO");

    agora = 15_000;
    expect(circuito.estado).toBe("ABERTO");
  });

  it("meio aberto, aceita só uma chamada de teste por vez", async () => {
    for (let i = 0; i < 3; i++) {
      await circuito.executar(falhar).catch(() => {});
    }

    agora = 10_000;

    let liberar!: () => void;
    const lenta = circuito.executar(
      () => new Promise<string>((resolve) => { liberar = () => resolve("ok"); })
    );

    await expect(circuito.executar(funcionar)).rejects.toBeInstanceOf(
      ErroCircuitoAberto
    );

    liberar();
    await expect(lenta).resolves.toBe("ok");
    expect(circuito.estado).toBe("FECHADO");
  });
});
