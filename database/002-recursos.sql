BEGIN;

-- CONTEXTO: CATALOGO
-- Cadastro inicial dos recursos institucionais

INSERT INTO recursos (
    id,
    nome,
    tipo,
    setor,
    capacidade,
    disponivel
)
VALUES
    (
        1,
        'Laboratório de Informática',
        'Laboratório',
        'DCC',
        '30 pessoas',
        TRUE
    ),
    (
        2,
        'Auditório Principal',
        'Espaço',
        'Administração',
        '100 pessoas',
        TRUE
    ),
    (
        3,
        'Projetor Multimídia',
        'Equipamento',
        'DCC',
        '1 unidade',
        FALSE
    ),
    (
        4,
        'Laboratório de Eletrônica',
        'Laboratório',
        'Engenharia',
        '20 pessoas',
        TRUE
    ),
    (
        5,
        'Sala de Reuniões',
        'Espaço',
        'Administração',
        '15 pessoas',
        TRUE
    ),
    (
        6,
        'Notebook Institucional',
        'Equipamento',
        'DCC',
        '1 unidade',
        TRUE
    )
ON CONFLICT (id) DO NOTHING;

-- Atualiza a sequência automática dos IDs

SELECT setval(
    pg_get_serial_sequence('recursos', 'id'),
    (SELECT MAX(id) FROM recursos)
);

COMMIT;