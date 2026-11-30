BEGIN;

-- Read model (CQRS): visão das reservas pronta para consulta, montada
-- a partir dos eventos publicados pelo contexto de Reserva. Combina os
-- dados da reserva com os do recurso copiados do Catálogo, sem consultar
-- nenhum outro serviço na hora da leitura.

CREATE TABLE IF NOT EXISTS visao_reservas (
    reserva_id INTEGER PRIMARY KEY,
    recurso_id INTEGER NOT NULL,
    recurso_nome VARCHAR(150),
    recurso_tipo VARCHAR(50),
    recurso_setor VARCHAR(100),
    solicitante VARCHAR(150),
    finalidade TEXT,
    inicio TIMESTAMPTZ,
    fim TIMESTAMPTZ,
    status VARCHAR(20) NOT NULL,
    motivo TEXT,
    solicitada_em TIMESTAMPTZ,
    atualizada_em TIMESTAMPTZ NOT NULL,
    total_eventos INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_visao_reservas_status
ON visao_reservas (status);

CREATE INDEX IF NOT EXISTS idx_visao_reservas_setor
ON visao_reservas (recurso_setor);

-- Garante a idempotência da projeção: cada evento é aplicado uma vez.
CREATE TABLE IF NOT EXISTS eventos_processados (
    evento_id UUID PRIMARY KEY,
    tipo VARCHAR(100) NOT NULL,
    processado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMIT;
