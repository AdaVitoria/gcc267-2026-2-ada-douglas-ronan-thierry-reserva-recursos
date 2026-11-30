import type amqp from "amqplib";

/**
 * Topologia do RabbitMQ. Os eventos são publicados em um exchange do
 * tipo topic, usando o tipo do evento como routing key. Cada serviço
 * consumidor tem a própria fila, ligada só aos eventos que lhe interessam.
 */
export const EXCHANGE =
  process.env.RABBITMQ_EXCHANGE ?? "reservamais.eventos";

export const FILAS = [
  {
    nome: process.env.RABBITMQ_QUEUE ?? "reservamais.notificacoes",
    eventos: ["NOTIFICACAO_SOLICITADA"],
  },
  {
    nome:
      process.env.RABBITMQ_QUEUE_CONSULTA ?? "reservamais.consulta",
    eventos: ["RESERVA_SOLICITADA", "RESERVA_STATUS_ALTERADO"],
  },
];

/**
 * Declara exchange, filas e ligações. As operações são idempotentes.
 * O publicador declara tudo antes de publicar para que nenhum evento
 * seja descartado por ainda não existir uma fila ligada ao exchange.
 */
export async function declararTopologia(
  canal: Pick<amqp.Channel, "assertExchange" | "assertQueue" | "bindQueue">
): Promise<void> {
  await canal.assertExchange(EXCHANGE, "topic", { durable: true });

  for (const fila of FILAS) {
    const filaInvalidos = `${fila.nome}.invalidos`;

    await canal.assertQueue(filaInvalidos, { durable: true });

    await canal.assertQueue(fila.nome, {
      durable: true,
      arguments: {
        "x-dead-letter-exchange": "",
        "x-dead-letter-routing-key": filaInvalidos,
      },
    });

    for (const evento of fila.eventos) {
      await canal.bindQueue(fila.nome, EXCHANGE, evento);
    }
  }
}
