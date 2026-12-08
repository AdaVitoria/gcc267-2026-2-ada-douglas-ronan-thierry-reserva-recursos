#!/usr/bin/env bash
# Recria os bancos de testes no PostgreSQL do Docker Compose e aplica
# as migrações de cada serviço. Requer `docker compose up` em execução.
set -euo pipefail
cd "$(dirname "$0")/.."

psql_reserva() {
  docker compose exec -T -e PGOPTIONS="-c client_min_messages=warning" postgres psql -q -v ON_ERROR_STOP=1 -U reserva "$@"
}

recriar() {
  psql_reserva -d postgres -c "DROP DATABASE IF EXISTS $1;"
  psql_reserva -d postgres -c "CREATE DATABASE $1;"
}

recriar reservamais_test
for f in 001-inicial 003-separacao-catalogo 004-outbox 005-saga 006-correlacao; do
  psql_reserva -d reservamais_test < "database/$f.sql"
done

recriar catalogo_test
for f in 001-inicial 003-bloqueios 004-compensacoes; do
  psql_reserva -d catalogo_test < "services/catalogo/database/$f.sql"
done

recriar consulta_test
for f in services/consulta/database/*.sql; do
  psql_reserva -d consulta_test < "$f"
done

recriar notificacao_test
for f in services/notificacao/database/*.sql; do
  psql_reserva -d notificacao_test < "$f"
done

echo "Bancos de testes prontos."
