# ADR 0007 — RabbitMQ e Transactional Outbox

## Status

Proposto — 2026-11-29. Passa a aceito com a aprovação
do PR do Desafio 4, conforme o [ADR 0000](0000-registro-de-decisoes.md).

## Contexto

Com a extração do contexto de Notificação para um microsserviço
independente, tornou-se necessário estabelecer uma comunicação
assíncrona entre os contextos de Reserva e Notificação.

A comunicação exclusivamente síncrona poderia comprometer a
criação de reservas caso o serviço de Notificação estivesse
indisponível.

Também surgiu a necessidade de garantir que os eventos fossem
preservados mesmo durante falhas de comunicação.

## Decisão

Utilizar RabbitMQ como broker de mensagens e implementar o
padrão Transactional Outbox no contexto de Reserva.

A alteração da reserva e o registro do evento na tabela
outbox_eventos ocorrem dentro da mesma transação PostgreSQL.

Um publicador iniciado junto ao servidor Next.js consulta
periodicamente os eventos pendentes e os envia ao RabbitMQ.

A publicação utiliza mensagens persistentes, fila durável
e confirmações do broker.

O evento somente é marcado como publicado após a confirmação
do RabbitMQ.

### Configuração

- Broker: RabbitMQ 4.
- Biblioteca: amqplib.
- Fila principal: reservamais.notificacoes.
- Fila de mensagens inválidas: reservamais.notificacoes.invalidos.
- Tipo de evento: NOTIFICACAO_SOLICITADA.
- Identificador do evento: UUID.
- Intervalo de consulta quando não há eventos: 2 segundos.
- Intervalo de reconexão após falha: 5 segundos.

## Consequências

### Positivas

- Comunicação assíncrona entre os contextos.
- Redução do acoplamento entre Reserva e Notificação.
- Persistência dos eventos durante falhas do broker.
- Recuperação automática após indisponibilidade.
- Registro de tentativas de publicação e erros.
- Consistência transacional entre reservas e eventos.

### Negativas

- Maior complexidade da infraestrutura.
- Consistência eventual entre os contextos.
- Possibilidade de entrega duplicada de eventos.
- Necessidade de monitorar os eventos pendentes.
- Necessidade de manutenção da tabela Outbox.

## Validação

Foram realizados testes automatizados de integração com
PostgreSQL e testes manuais utilizando Docker Compose.

O cenário de falha foi executado da seguinte maneira:

1. Interrupção proposital do RabbitMQ.
2. Criação de uma reserva pela interface Web.
3. Confirmação da persistência do evento no Outbox.
4. Verificação de que a notificação ainda não estava disponível.
5. Restabelecimento do RabbitMQ.
6. Reconexão automática do publicador e do consumidor.
7. Publicação do evento pendente.
8. Exibição da notificação na interface Web.

O teste foi concluído com sucesso, sem necessidade de
reiniciar a aplicação Web ou recriar a reserva.

## Limitações atuais

O publicador está integrado ao processo do servidor Next.js.

A arquitetura admite entregas repetidas, exigindo que o
consumidor seja idempotente.

Ainda não existe uma política automatizada de retenção
dos eventos publicados na tabela Outbox.

Os testes de recuperação do RabbitMQ foram realizados
manualmente e ainda não estão automatizados na CI.
