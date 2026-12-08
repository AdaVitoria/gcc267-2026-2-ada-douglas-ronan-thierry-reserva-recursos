BEGIN;

ALTER TABLE reservas
DROP CONSTRAINT IF EXISTS reservas_recurso_id_fkey;

COMMIT;