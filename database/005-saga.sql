BEGIN;

CREATE TABLE IF NOT EXISTS sagas_reserva (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reserva_id INTEGER NOT NULL REFERENCES reservas(id),
    status VARCHAR(30) NOT NULL DEFAULT 'INICIADA',
    tentativas INTEGER NOT NULL DEFAULT 0,
    ultimo_erro TEXT,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    finalizado_em TIMESTAMPTZ,

    CONSTRAINT chk_saga_status CHECK (
        status IN (
            'INICIADA',
            'RECURSO_BLOQUEADO',
            'CONCLUIDA',
            'COMPENSANDO',
            'COMPENSADA',
            'FALHA_COMPENSACAO'
        )
    )
);

CREATE INDEX IF NOT EXISTS idx_sagas_reserva
    ON sagas_reserva (reserva_id);

CREATE INDEX IF NOT EXISTS idx_sagas_status
    ON sagas_reserva (status);

CREATE UNIQUE INDEX IF NOT EXISTS idx_saga_reserva_ativa
    ON sagas_reserva (reserva_id)
    WHERE status NOT IN ('COMPENSADA');

COMMIT;