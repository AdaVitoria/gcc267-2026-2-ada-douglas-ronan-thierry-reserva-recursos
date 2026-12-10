import amqp from "amqplib";

import { aplicarEvento } from "./projecao.repository";
import { eventoValido } from "./evento";

const RABBITMQ_URL =
  process.env.RABBITMQ_URL ??
  "amqp://reservamais:reservamais_dev@127.0.0.1:5672";

const FILA =
  process.env.RABBITMQ_QUEUE ??
  "reservamais.consulta";

const EXCHANGE =
  process.env.RABBITMQ_EXCHANGE ??
  "reservamais.eventos";

// Eventos que alimentam o read model.
const EVENTOS = ["RESERVA_SOLICITADA", "RESERVA_STATUS_ALTERADO"];

function aguardar(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function iniciarConsumidor(): Promise<void> {
  while (true) {
    let conexao:
      | Awaited<ReturnType<typeof amqp.connect>>
      | undefined;

    try {
      conexao = await amqp.connect(RABBITMQ_URL);

      const encerrada = new Promise<void>((resolve) => {
        conexao!.once("close", resolve);
      });

      conexao.on("error", (erro) => {
        console.error("[RabbitMQ] Erro de conexão:", erro);
      });

      const canal = await conexao.createChannel();

      canal.on("error", (erro) => {
        console.error("[RabbitMQ] Erro no canal:", erro);
      });

      const canalEncerrado = new Promise<void>((resolve) => {
        canal.once("close", resolve);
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

      await canal.assertExchange(EXCHANGE, "topic", {
        durable: true,
      });

      for (const evento of EVENTOS) {
        await canal.bindQueue(FILA, EXCHANGE, evento);
      }

      await canal.prefetch(1);

      await canal.consume(
        FILA,
        async (mensagem) => {
          if (!mensagem) {
            await conexao?.close().catch(() => {});
            return;
          }

          let evento: unknown;

          try {
            evento = JSON.parse(
              mensagem.content.toString("utf8")
            );
          } catch {
            console.error("[RabbitMQ] JSON inválido.");
            canal.nack(mensagem, false, false);
            return;
          }

          if (!eventoValido(evento)) {
            console.error("[RabbitMQ] Evento inválido.");
            canal.nack(mensagem, false, false);
            return;
          }

          try {
            const registrado =
              await aplicarEvento(evento);

            canal.ack(mensagem);

            console.log(
              registrado
                ? `[RabbitMQ] Evento processado: ${evento.id}`
                : `[RabbitMQ] Evento duplicado ignorado: ${evento.id}`
            );
          } catch (erro) {
            console.error(
              "[RabbitMQ] Falha no processamento:",
              erro
            );

            await aguardar(5000);

            try {
              canal.nack(mensagem, false, true);
            } catch {
              // A mensagem será reenviada se o canal fechar.
            }
          }
        },
        { noAck: false }
      );

      console.log(
        `[RabbitMQ] Consumidor conectado à fila ${FILA}`
      );

      await Promise.race([encerrada, canalEncerrado]);
    } catch (erro) {
      console.error("[RabbitMQ] Falha na conexão:", erro);
    } finally {
      if (conexao) {
        await conexao.close().catch(() => {});
      }
    }

    console.log("[RabbitMQ] Reconectando em 5 segundos...");

    await aguardar(5000);
  }
}
