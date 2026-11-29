BEGIN;

CREATE TABLE IF NOT EXISTS outbox_eventos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tipo VARCHAR(100) NOT NULL,
    agregado_id INTEGER NOT NULL,
    payload JSONB NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    publicado_em TIMESTAMPTZ,
    tentativas INTEGER NOT NULL DEFAULT 0,
    ultimo_erro TEXT
);

CREATE INDEX IF NOT EXISTS idx_outbox_eventos_pendentes
ON outbox_eventos (criado_em)
WHERE publicado_em IS NULL;

COMMIT;
