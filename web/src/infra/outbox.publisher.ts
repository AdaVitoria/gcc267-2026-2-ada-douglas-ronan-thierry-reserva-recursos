import amqp from "amqplib";
import { pool } from "./database";

const RABBITMQ_URL =
  process.env.RABBITMQ_URL ??
  "amqp://reservamais:reservamais_dev@127.0.0.1:5672";

const FILA =
  process.env.RABBITMQ_QUEUE ??
  "reservamais.notificacoes";

interface EventoOutbox {
  id: string;
  tipo: string;
  payload: unknown;
}

function aguardar(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function publicarProximoEvento(
  canal: amqp.ConfirmChannel
): Promise<boolean> {
  const cliente = await pool.connect();

  let evento: EventoOutbox | undefined;

  try {
    await cliente.query("BEGIN");

    const resultado = await cliente.query<EventoOutbox>(`
      SELECT id, tipo, payload
      FROM outbox_eventos
      WHERE publicado_em IS NULL
      ORDER BY criado_em, id
      LIMIT 1
      FOR UPDATE SKIP LOCKED
    `);

    evento = resultado.rows[0];

    if (!evento) {
      await cliente.query("COMMIT");
      return false;
    }

    canal.sendToQueue(
      FILA,
      Buffer.from(JSON.stringify(evento)),
      {
        persistent: true,
        contentType: "application/json",
        messageId: evento.id,
        type: evento.tipo,
      }
    );

    await canal.waitForConfirms();

    await cliente.query(
      `
        UPDATE outbox_eventos
        SET publicado_em = NOW(),
            tentativas = tentativas + 1,
            ultimo_erro = NULL
        WHERE id = $1
      `,
      [evento.id]
    );

    await cliente.query("COMMIT");

    console.log(
      `[Outbox] Evento publicado: ${evento.id}`
    );

    return true;
  } catch (erro) {
    await cliente.query("ROLLBACK");

    if (evento) {
      await cliente.query(
        `
          UPDATE outbox_eventos
          SET tentativas = tentativas + 1,
              ultimo_erro = $2
          WHERE id = $1
            AND publicado_em IS NULL
        `,
        [
          evento.id,
          erro instanceof Error
            ? erro.message
            : String(erro),
        ]
      );
    }

    throw erro;
  } finally {
    cliente.release();
  }
}

export async function iniciarPublicadorOutbox(): Promise<void> {
  while (true) {
    let conexao:
      | Awaited<ReturnType<typeof amqp.connect>>
      | undefined;

    try {
      conexao = await amqp.connect(RABBITMQ_URL);

      let conectado = true;

      conexao.on("error", (erro) => {
        console.error("[Outbox] Erro de conexão:", erro);
      });

      conexao.on("close", () => {
        conectado = false;
      });

      const canal = await conexao.createConfirmChannel();

      canal.on("error", (erro) => {
        console.error("[Outbox] Erro no canal:", erro);
      });

      canal.on("close", () => {
        conectado = false;
      });

      const filaInvalidos = `${FILA}.invalidos`;

      await canal.assertQueue(filaInvalidos, {
        durable: true,
      });

      await canal.assertQueue(FILA, {
        durable: true,
        arguments: {
          "x-dead-letter-exchange": "",
          "x-dead-letter-routing-key": filaInvalidos,
        },
      });

      console.log("[Outbox] Publicador conectado ao RabbitMQ.");

      while (conectado) {
        const publicado = await publicarProximoEvento(canal);

        if (!publicado) {
          await aguardar(2000);
        }
      }
    } catch (erro) {
      console.error("[Outbox] Falha na publicação:", erro);
    } finally {
      if (conexao) {
        await conexao.close().catch(() => {});
      }
    }

    console.log("[Outbox] Reconectando em 5 segundos...");

    await aguardar(5000);
  }
}
