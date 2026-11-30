#!/usr/bin/env bash
# Reconstrói o read model do serviço de Consulta a partir dos eventos
# guardados no Outbox do contexto de Reserva (replay).
#
# 1. Esvazia a visão e o registro de eventos processados.
# 2. Marca os eventos de reserva como não publicados.
# 3. O publicador do Outbox os envia de novo, em ordem, e o consumidor
#    da Consulta reconstrói a visão. Os outros serviços não recebem
#    esses eventos, porque suas filas não estão ligadas a eles.
set -euo pipefail
cd "$(dirname "$0")/.."

docker compose exec -T postgres-consulta \
  psql -q -v ON_ERROR_STOP=1 -U consulta -d reservamais_consulta \
  -c "TRUNCATE visao_reservas, eventos_processados;"

docker compose exec -T postgres \
  psql -q -v ON_ERROR_STOP=1 -U reserva -d reservamais \
  -c "UPDATE outbox_eventos SET publicado_em = NULL
      WHERE tipo IN ('RESERVA_SOLICITADA', 'RESERVA_STATUS_ALTERADO');"

echo "Read model esvaziado e eventos reenviados ao publicador."
echo "Acompanhe com: docker compose logs -f consulta"
