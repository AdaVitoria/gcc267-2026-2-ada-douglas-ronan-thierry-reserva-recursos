import { describe, it, expect, vi } from "vitest";

import { comRetentativas } from "./retry";

const semEspera = () => Promise.resolve();

describe("Retentativas com espera exponencial", () => {
  it("repete até a operação funcionar", async () => {
    const operacao = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error("falha 1"))
      .mockRejectedValueOnce(new Error("falha 2"))
      .mockResolvedValue("ok");

    await expect(
      comRetentativas(operacao, { tentativas: 3, aguardar: semEspera })
    ).resolves.toBe("ok");

    expect(operacao).toHaveBeenCalledTimes(3);
  });

  it("desiste depois do limite e devolve o último erro", async () => {
    const operacao = vi.fn(() => Promise.reject(new Error("sempre falha")));

    await expect(
      comRetentativas(operacao, { tentativas: 3, aguardar: semEspera })
    ).rejects.toThrow("sempre falha");

    expect(operacao).toHaveBeenCalledTimes(3);
  });

  it("não repete erros que não devem ser repetidos", async () => {
    const operacao = vi.fn(() => Promise.reject(new Error("definitivo")));

    await expect(
      comRetentativas(operacao, {
        tentativas: 3,
        aguardar: semEspera,
        deveRepetir: () => false,
      })
    ).rejects.toThrow("definitivo");

    expect(operacao).toHaveBeenCalledTimes(1);
  });

  it("dobra a espera a cada nova tentativa", async () => {
    const esperas: number[] = [];

    await comRetentativas(() => Promise.reject(new Error("x")), {
      tentativas: 4,
      esperaInicialMs: 100,
      aguardar: async (ms) => {
        esperas.push(ms);
      },
    }).catch(() => {});

    // 100, 200, 400 ms mais até 20% de jitter.
    expect(esperas).toHaveLength(3);
    expect(esperas[0]).toBeGreaterThanOrEqual(100);
    expect(esperas[0]).toBeLessThan(120);
    expect(esperas[1]).toBeGreaterThanOrEqual(200);
    expect(esperas[2]).toBeGreaterThanOrEqual(400);
  });
});
