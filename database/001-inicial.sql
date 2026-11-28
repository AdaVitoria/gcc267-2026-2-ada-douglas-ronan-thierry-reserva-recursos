BEGIN;

-- CONTEXTO: CATALOGO

CREATE TABLE IF NOT EXISTS recursos (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(150) NOT NULL,
    tipo VARCHAR(50) NOT NULL,
    setor VARCHAR(100) NOT NULL,
    capacidade VARCHAR(50) NOT NULL,
    disponivel BOOLEAN NOT NULL DEFAULT TRUE,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- CONTEXTO: RESERVA

CREATE TABLE IF NOT EXISTS reservas (
    id SERIAL PRIMARY KEY,
    recurso_id INTEGER NOT NULL REFERENCES recursos(id),
    solicitante VARCHAR(150) NOT NULL,
    finalidade TEXT NOT NULL,
    inicio TIMESTAMPTZ NOT NULL,
    fim TIMESTAMPTZ NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDENTE',
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT periodo_valido CHECK (fim > inicio),

    CONSTRAINT status_valido CHECK (
        status IN (
            'PENDENTE',
            'CONFIRMADA',
            'REJEITADA',
            'CANCELADA'
        )
    )
);

-- CONTEXTO: NOTIFICACAO

CREATE TABLE IF NOT EXISTS notificacoes (
    id SERIAL PRIMARY KEY,
    reserva_id INTEGER NOT NULL REFERENCES reservas(id),
    mensagem TEXT NOT NULL,
    tipo VARCHAR(50) NOT NULL,
    lida BOOLEAN NOT NULL DEFAULT FALSE,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- INDICES

CREATE INDEX IF NOT EXISTS idx_reservas_recurso
ON reservas(recurso_id);

CREATE INDEX IF NOT EXISTS idx_reservas_periodo
ON reservas(inicio, fim);

CREATE INDEX IF NOT EXISTS idx_reservas_status
ON reservas(status);

CREATE INDEX IF NOT EXISTS idx_notificacoes_reserva
ON notificacoes(reserva_id);

COMMIT;