import amqp from "amqplib";
import { pool } from "./database";
import { declararTopologia, EXCHANGE } from "./mensageria";
import { log } from "./log";

const RABBITMQ_URL =
  process.env.RABBITMQ_URL ??
  "amqp://reservamais:reservamais_dev@127.0.0.1:5672";

interface EventoOutbox {
  id: string;
  tipo: string;
  payload: unknown;
  correlationId: string | null;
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
      SELECT id, tipo, payload, correlation_id AS "correlationId"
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

    canal.publish(
      EXCHANGE,
      evento.tipo,
      Buffer.from(
        JSON.stringify({
          id: evento.id,
          tipo: evento.tipo,
          payload: evento.payload,
        })
      ),
      {
        persistent: true,
        contentType: "application/json",
        messageId: evento.id,
        type: evento.tipo,
        // Leva o correlation-id da requisição original aos consumidores.
        correlationId: evento.correlationId ?? undefined,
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

    log.info("Evento publicado", {
      correlationId: evento.correlationId,
      eventoId: evento.id,
      tipo: evento.tipo,
    });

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
        log.erro("Outbox: erro de conexão com o RabbitMQ", erro);
      });

      conexao.on("close", () => {
        conectado = false;
      });

      const canal = await conexao.createConfirmChannel();

      canal.on("error", (erro) => {
        log.erro("Outbox: erro no canal do RabbitMQ", erro);
      });

      canal.on("close", () => {
        conectado = false;
      });

      await declararTopologia(canal);

      log.info("Publicador do Outbox conectado ao RabbitMQ");

      while (conectado) {
        const publicado = await publicarProximoEvento(canal);

        if (!publicado) {
          await aguardar(2000);
        }
      }
    } catch (erro) {
      log.erro("Outbox: falha na publicação", erro);
    } finally {
      if (conexao) {
        await conexao.close().catch(() => {});
      }
    }

    log.aviso("Outbox: reconectando ao RabbitMQ em 5 segundos");

    await aguardar(5000);
  }
}
