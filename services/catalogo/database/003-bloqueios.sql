BEGIN;

CREATE TABLE IF NOT EXISTS bloqueios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    saga_id UUID NOT NULL UNIQUE,
    reserva_id INTEGER NOT NULL,
    recurso_id INTEGER NOT NULL REFERENCES recursos(id),
    inicio TIMESTAMPTZ NOT NULL,
    fim TIMESTAMPTZ NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ATIVO',
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    liberado_em TIMESTAMPTZ,

    CONSTRAINT chk_bloqueio_periodo
        CHECK (fim > inicio),

    CONSTRAINT chk_bloqueio_status
        CHECK (status IN ('ATIVO', 'LIBERADO'))
);

CREATE INDEX IF NOT EXISTS idx_bloqueios_recurso_periodo
    ON bloqueios (recurso_id, inicio, fim)
    WHERE status = 'ATIVO';

CREATE INDEX IF NOT EXISTS idx_bloqueios_reserva
    ON bloqueios (reserva_id);

COMMIT;