BEGIN;

-- Correlation-id da requisição que originou o evento ou a SAGA.
-- Permite seguir uma ação do usuário pelos logs de todos os serviços,
-- inclusive depois do RabbitMQ e de compensações retomadas.

ALTER TABLE outbox_eventos
ADD COLUMN IF NOT EXISTS correlation_id VARCHAR(100);

ALTER TABLE sagas_reserva
ADD COLUMN IF NOT EXISTS correlation_id VARCHAR(100);

COMMIT;
