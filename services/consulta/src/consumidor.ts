import amqp from "amqplib";

import { aplicarEvento } from "./projecao.repository";
import { eventoValido } from "./evento";
import { executarComCorrelacao, log } from "./observabilidade";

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

async function processarMensagem(
  canal: amqp.Channel,
  mensagem: amqp.ConsumeMessage
): Promise<void> {
  let evento: unknown;

  try {
    evento = JSON.parse(mensagem.content.toString("utf8"));
  } catch {
    log.erro("Mensagem com JSON inválido enviada para a fila de inválidos");
    canal.nack(mensagem, false, false);
    return;
  }

  if (!eventoValido(evento)) {
    log.erro("Evento inválido enviado para a fila de inválidos", undefined, {
      messageId: mensagem.properties.messageId,
    });
    canal.nack(mensagem, false, false);
    return;
  }

  try {
    const registrado = await aplicarEvento(evento);

    canal.ack(mensagem);

    log.info(
      registrado ? "Evento processado" : "Evento duplicado ignorado",
      { eventoId: evento.id, tipo: evento.tipo }
    );
  } catch (erro) {
    log.erro("Falha no processamento; a mensagem volta para a fila", erro, {
      eventoId: evento.id,
    });

    await aguardar(5000);

    try {
      canal.nack(mensagem, false, true);
    } catch {
      // A mensagem será reenviada se o canal fechar.
    }
  }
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
        log.erro("Erro de conexão com o RabbitMQ", erro);
      });

      const canal = await conexao.createChannel();

      canal.on("error", (erro) => {
        log.erro("Erro no canal do RabbitMQ", erro);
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

          // Os logs do processamento carregam o correlation-id da
          // requisição que gerou o evento, recebido nas propriedades AMQP.
          await executarComCorrelacao(
            mensagem.properties.correlationId,
            () => processarMensagem(canal, mensagem)
          );
        },
        { noAck: false }
      );

      log.info(`Consumidor conectado à fila ${FILA}`);

      await Promise.race([encerrada, canalEncerrado]);
    } catch (erro) {
      log.erro("Falha na conexão com o RabbitMQ", erro);
    } finally {
      if (conexao) {
        await conexao.close().catch(() => {});
      }
    }

    log.aviso("Reconectando ao RabbitMQ em 5 segundos");

    await aguardar(5000);
  }
}
