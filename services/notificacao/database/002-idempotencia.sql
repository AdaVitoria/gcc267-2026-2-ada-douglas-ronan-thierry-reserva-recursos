BEGIN;

ALTER TABLE notificacoes
ADD COLUMN IF NOT EXISTS evento_id UUID;

CREATE UNIQUE INDEX IF NOT EXISTS idx_notificacoes_evento_id
ON notificacoes (evento_id);

COMMIT;
