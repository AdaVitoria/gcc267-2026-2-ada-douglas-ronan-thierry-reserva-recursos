#!/usr/bin/env bash
# Executa os testes de todos os serviços contra os bancos de testes.
# Rode antes ./scripts/preparar-testes.sh.
set -euo pipefail
cd "$(dirname "$0")/.."

BASE="postgresql://reserva:reserva_dev@127.0.0.1:55432"

echo "== Web (Reserva, Outbox e SAGA)"
TEST_DATABASE_URL="$BASE/reservamais_test" npm --prefix web test

echo "== Catálogo"
TEST_DATABASE_URL="$BASE/catalogo_test" npm --prefix services/catalogo test

echo "== Notificação"
TEST_DATABASE_URL="$BASE/notificacao_test" npm --prefix services/notificacao test

echo "== Consulta (read model)"
TEST_DATABASE_URL="$BASE/consulta_test" npm --prefix services/consulta test
