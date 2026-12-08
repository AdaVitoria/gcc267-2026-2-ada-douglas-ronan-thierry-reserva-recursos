#!/usr/bin/env bash
# Mostra, em ordem de tempo, os logs de todos os serviços que
# pertencem a uma mesma ação do usuário (mesmo correlation-id).
#
# Uso: ./scripts/rastrear.sh <correlation-id>
# O id aparece no cabeçalho x-correlation-id de toda resposta da API.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ $# -ne 1 ]; then
  echo "Uso: $0 <correlation-id>" >&2
  exit 1
fi

docker compose logs --no-log-prefix --no-color \
  web catalogo notificacao consulta 2>/dev/null \
  | grep -F "\"correlationId\":\"$1\"" \
  | sort
