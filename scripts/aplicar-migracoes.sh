#!/usr/bin/env bash
# Aplica todas as migrações nos bancos de um ambiente que já existia.
# Os scripts SQL são idempotentes: aplicar de novo não altera dados.
# Em volumes novos isso não é necessário: o PostgreSQL aplica os
# scripts sozinho na primeira inicialização.
set -euo pipefail
cd "$(dirname "$0")/.."

aplicar() {
  local servico=$1 usuario=$2 banco=$3
  shift 3
  for f in "$@"; do
    echo "$servico: $f"
    docker compose exec -T -e PGOPTIONS="-c client_min_messages=warning" "$servico" \
      psql -q -v ON_ERROR_STOP=1 -U "$usuario" -d "$banco" < "$f"
  done
}

aplicar postgres reserva reservamais database/*.sql
aplicar postgres-catalogo catalogo reservamais_catalogo services/catalogo/database/*.sql
aplicar postgres-notificacao notificacao reservamais_notificacao services/notificacao/database/*.sql
aplicar postgres-consulta consulta reservamais_consulta services/consulta/database/*.sql

echo "Migrações aplicadas."
