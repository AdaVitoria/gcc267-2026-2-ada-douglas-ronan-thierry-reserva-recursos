# ADR 0008 — Consumidor idempotente

## Status

Proposto — 2026-11-29. Passa a aceito com a aprovação
do PR do Desafio 4, conforme o [ADR 0000](0000-registro-de-decisoes.md).

## Contexto

A comunicação assíncrona utilizando RabbitMQ e Transactional
Outbox admite a entrega repetida de mensagens.

Uma falha entre a confirmação do broker e a atualização
do evento no Outbox pode provocar sua republicação.

Sem um mecanismo de idempotência, o processamento repetido
do mesmo evento poderia gerar notificações duplicadas.

## Decisão

Implementar um consumidor idempotente no microsserviço
de Notificação.

Cada evento possui um identificador único no formato UUID.

O banco de dados de Notificação possui uma coluna evento_id
com um índice de unicidade.

O consumidor utiliza a operação PostgreSQL:

    INSERT ... ON CONFLICT (evento_id) DO NOTHING

Dessa forma, o processamento repetido de um mesmo evento
não gera uma nova notificação.

O reconhecimento da mensagem no RabbitMQ (ACK) ocorre
somente após o processamento bem-sucedido no banco de dados.

Em caso de falha temporária, a mensagem pode retornar à fila
para uma nova tentativa de processamento.

Mensagens inválidas são encaminhadas para uma fila separada.

## Consequências

### Positivas

- Prevenção de notificações duplicadas.
- Segurança no reprocessamento de eventos.
- Recuperação após falhas temporárias.
- Controle de unicidade garantido pelo PostgreSQL.
- Maior confiabilidade da comunicação assíncrona.

### Negativas

- Necessidade de armazenar o identificador dos eventos.
- Necessidade de manter um índice adicional no banco.
- Possibilidade de novas tentativas de processamento.
- Necessidade de monitorar mensagens inválidas.

## Validação

Foi realizado um teste manual de republicação de evento
utilizando Docker Compose, PostgreSQL e RabbitMQ.

O evento utilizado foi:

- ID: 5de27426-e587-4cbe-951d-5b579c58c91a.
- Reserva: 13.
- Tipo: NOTIFICACAO_SOLICITADA.

Procedimento:

1. Criar uma reserva durante a indisponibilidade do RabbitMQ.
2. Restabelecer o RabbitMQ.
3. Confirmar o processamento do evento.
4. Verificar a existência de uma única notificação.
5. Alterar a marcação de publicação do evento no Outbox.
6. Aguardar a republicação automática.
7. Consultar novamente a quantidade de notificações.
8. Verificar os logs do consumidor.

Resultado:

- Quantidade de notificações antes da republicação: 1.
- Quantidade de notificações após a republicação: 1.

Evidências registradas nos logs:

    [RabbitMQ] Evento processado: 5de27426-e587-4cbe-951d-5b579c58c91a
    [RabbitMQ] Evento duplicado ignorado: 5de27426-e587-4cbe-951d-5b579c58c91a

O teste confirmou a idempotência do consumidor.

## Limitações atuais

O teste de republicação foi realizado manualmente.

Ainda não existe um limite automatizado de tentativas
para mensagens que apresentam falhas persistentes
durante o processamento.

O monitoramento das filas é realizado pela interface
administrativa do RabbitMQ e pelos logs dos containers.
