# ADR 0011 — Circuit breaker, retentativas e rastreamento por correlation-id

## Status

Proposto — 2026-11-29. Passa a aceito com a aprovação
do PR do Desafio 7, conforme o [ADR 0000](0000-registro-de-decisoes.md).

## Contexto

A aplicação Web (BFF) chama três serviços por HTTP: Catálogo,
Notificação e Consulta. Antes desta decisão:

- com um serviço fora do ar, cada requisição esperava o timeout
  inteiro antes de falhar, e a tela inteira ficava lenta;
- uma falha momentânea de rede derrubava a operação, mesmo quando
  repetir resolveria;
- não havia como juntar os logs dos cinco processos que participam de
  uma mesma ação do usuário (BFF, Catálogo, publicador do Outbox,
  Notificação e Consulta).

## Decisão

### Resiliência nas chamadas HTTP

Toda chamada do BFF a outro serviço passa por
[http-resiliente.ts](../../web/src/infra/http-resiliente.ts):

1. **Timeout** de 2 s por tentativa (`HTTP_TIMEOUT_MS`).
2. **Retentativas** com espera exponencial e jitter (200 ms, 400 ms),
   **só para operações idempotentes**: `GET`, o `PUT` de bloqueio e o
   `DELETE` de liberação do Catálogo, e marcar notificação como lida.
   Criar reserva não é repetido.
3. **Circuit breaker** por dependência
   ([circuit-breaker.ts](../../web/src/infra/circuit-breaker.ts)):
   - depois de 3 falhas seguidas o circuito **abre** e as chamadas
     falham na hora, sem tocar a rede;
   - após 15 s fica **meio aberto** e deixa uma única chamada de teste;
   - se ela funcionar, **fecha**; se falhar, abre de novo.

   Respostas 4xx são respostas de negócio e não contam como falha.
   Um circuito por serviço garante que a queda de um não afeta os
   outros. O estado dos circuitos aparece em `GET /api/health`.

A implementação é própria, em vez de uma biblioteca, para que a
equipe consiga explicar cada estado e testá-lo com um relógio falso.

### Degradação

| Dependência fora | Comportamento |
| --- | --- |
| Catálogo | A lista de recursos vem da última cópia obtida, com aviso na tela. Criar e aprovar reservas falham com mensagem clara; a SAGA desfaz a aprovação. |
| Notificação | A central de notificações mostra erro; reservas continuam funcionando, e os eventos esperam na fila. |
| Consulta | O painel mostra um aviso e os indicadores usam a lista local de reservas. |

### Rastreamento por correlation-id

1. O BFF reaproveita o cabeçalho `x-correlation-id` recebido ou gera um
   UUID, e o devolve na resposta.
2. O id fica em um `AsyncLocalStorage`, sem ser passado de função em
   função, e é propagado:
   - nas chamadas HTTP aos serviços, pelo mesmo cabeçalho;
   - na coluna `correlation_id` do Outbox e da tabela `sagas`;
   - na propriedade `correlationId` da mensagem AMQP;
   - no processamento dos consumidores e na retomada de compensações.
3. Todos os serviços registram **logs em JSON**, uma linha por evento,
   sempre com `ts`, `servico` e `correlationId`.

`./scripts/rastrear.sh <id>` junta, em ordem de tempo, as linhas de
todos os serviços para uma ação.

## Consequências

- Com uma dependência fora, a tela responde em milissegundos depois
  que o circuito abre, em vez de esperar timeouts.
- O estado do circuito é por processo. Com várias instâncias do BFF,
  cada uma aprende sozinha que a dependência caiu.
- A cópia da lista de recursos fica em memória: se o BFF reiniciar
  com o Catálogo fora, não há cópia para mostrar.
- Os logs ainda são lidos pelo `docker compose logs`. Enviar para uma
  ferramenta como OpenTelemetry ou Loki fica como evolução.
- Os testes estão em
  [circuit-breaker.test.ts](../../web/src/infra/circuit-breaker.test.ts),
  [retry.test.ts](../../web/src/infra/retry.test.ts),
  [http-resiliente.test.ts](../../web/src/infra/http-resiliente.test.ts)
  e [rota.test.ts](../../web/src/infra/rota.test.ts).
