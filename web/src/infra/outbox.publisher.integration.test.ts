import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
} from "vitest";

import type amqp from "amqplib";

const urlTeste = process.env.TEST_DATABASE_URL;

// Agregado reservado aos testes, para não colidir com outros dados.
const AGREGADO_TESTE = 2147480002;

interface MensagemEnviada {
  exchange: string;
  routingKey: string;
  conteudo: unknown;
  opcoes: amqp.Options.Publish | undefined;
}

// Canal falso: registra o que foi enviado e simula a confirmação do broker.
function criarCanalFalso(confirmar: boolean) {
  const enviadas: MensagemEnviada[] = [];

  const canal = {
    publish(
      exchange: string,
      routingKey: string,
      conteudo: Buffer,
      opcoes?: amqp.Options.Publish
    ) {
      enviadas.push({
        exchange,
        routingKey,
        conteudo: JSON.parse(conteudo.toString("utf8")),
        opcoes,
      });
      return true;
    },

    async waitForConfirms() {
      if (!confirmar) {
        throw new Error("Broker não confirmou a publicação.");
      }
    },
  };

  return {
    canal: canal as unknown as amqp.ConfirmChannel,
    enviadas,
  };
}

describe.skipIf(!urlTeste)("Publicador do Outbox (PostgreSQL)", () => {
  let pool: typeof import("./database").pool;
  let publicarProximoEvento: typeof import("./outbox.publisher").publicarProximoEvento;

  // Data antiga: garante que o publicador escolha primeiro os eventos deste teste.
  async function inserirEventoPendente(): Promise<string> {
    const resultado = await pool.query<{ id: string }>(
      `INSERT INTO outbox_eventos (
         tipo, agregado_id, payload, criado_em, correlation_id
       )
       VALUES (
         'NOTIFICACAO_SOLICITADA', $1, $2::jsonb,
         '2000-01-01T00:00:00Z', 'corr-teste-outbox'
       )
       RETURNING id`,
      [
        AGREGADO_TESTE,
        JSON.stringify({
          reservaId: AGREGADO_TESTE,
          tipo: "SOLICITACAO",
          mensagem: "Evento de teste do publicador.",
        }),
      ]
    );

    return resultado.rows[0].id;
  }

  async function buscarEvento(id: string) {
    const resultado = await pool.query(
      `SELECT publicado_em, tentativas, ultimo_erro
       FROM outbox_eventos WHERE id = $1`,
      [id]
    );

    return resultado.rows[0];
  }

  beforeAll(async () => {
    if (
      !urlTeste ||
      new URL(urlTeste).pathname !== "/reservamais_test"
    ) {
      throw new Error("Banco de testes invalido.");
    }

    process.env.DATABASE_URL = urlTeste;

    pool = (await import("./database")).pool;

    publicarProximoEvento = (
      await import("./outbox.publisher")
    ).publicarProximoEvento;

    await pool.query(
      "DELETE FROM outbox_eventos WHERE agregado_id = $1",
      [AGREGADO_TESTE]
    );
  });

  afterAll(async () => {
    if (!pool) return;

    try {
      await pool.query(
        "DELETE FROM outbox_eventos WHERE agregado_id = $1",
        [AGREGADO_TESTE]
      );
    } finally {
      await pool.end();
    }
  });

  it("grava no Outbox o correlation-id da requisição em andamento", async () => {
    const { executarComCorrelacao } = await import("./correlacao");
    const { registrarEvento } = await import("./outbox.repository");

    const cliente = await pool.connect();

    try {
      await executarComCorrelacao("corr-da-requisicao", () =>
        registrarEvento(cliente, "NOTIFICACAO_SOLICITADA", AGREGADO_TESTE, {
          reservaId: AGREGADO_TESTE,
          tipo: "SOLICITACAO",
          mensagem: "Evento com correlação.",
        })
      );
    } finally {
      cliente.release();
    }

    const resultado = await pool.query(
      `SELECT correlation_id FROM outbox_eventos
       WHERE agregado_id = $1 AND correlation_id = 'corr-da-requisicao'`,
      [AGREGADO_TESTE]
    );

    expect(resultado.rows).toHaveLength(1);

    // Remove para não interferir na ordem dos próximos testes.
    await pool.query(
      "DELETE FROM outbox_eventos WHERE correlation_id = 'corr-da-requisicao'"
    );
  });

  it("publica o evento pendente e o marca como publicado após a confirmação", async () => {
    const id = await inserirEventoPendente();
    const { canal, enviadas } = criarCanalFalso(true);

    const publicado = await publicarProximoEvento(canal);

    expect(publicado).toBe(true);
    expect(enviadas).toHaveLength(1);
    expect(enviadas[0].exchange).toBe("reservamais.eventos");
    expect(enviadas[0].routingKey).toBe("NOTIFICACAO_SOLICITADA");
    expect(enviadas[0].opcoes?.messageId).toBe(id);
    expect(enviadas[0].opcoes?.persistent).toBe(true);
    // O correlation-id da requisição original segue para o RabbitMQ.
    expect(enviadas[0].opcoes?.correlationId).toBe("corr-teste-outbox");
    expect(enviadas[0].conteudo).toMatchObject({
      id,
      tipo: "NOTIFICACAO_SOLICITADA",
    });

    const evento = await buscarEvento(id);

    expect(evento.publicado_em).not.toBeNull();
    expect(evento.tentativas).toBe(1);
    expect(evento.ultimo_erro).toBeNull();
  });

  it("mantém o evento pendente quando o broker não confirma", async () => {
    const id = await inserirEventoPendente();
    const { canal } = criarCanalFalso(false);

    await expect(
      publicarProximoEvento(canal)
    ).rejects.toThrow("Broker não confirmou a publicação.");

    const evento = await buscarEvento(id);

    expect(evento.publicado_em).toBeNull();
    expect(evento.tentativas).toBe(1);
    expect(evento.ultimo_erro).toBe(
      "Broker não confirmou a publicação."
    );
  });

  it("republica o evento que falhou quando o broker volta", async () => {
    const { canal, enviadas } = criarCanalFalso(true);

    const publicado = await publicarProximoEvento(canal);

    expect(publicado).toBe(true);
    expect(enviadas).toHaveLength(1);

    const id = enviadas[0].opcoes?.messageId as string;
    const evento = await buscarEvento(id);

    expect(evento.publicado_em).not.toBeNull();
    expect(evento.tentativas).toBe(2);
    expect(evento.ultimo_erro).toBeNull();
  });
});
