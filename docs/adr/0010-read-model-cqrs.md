# ADR 0010 — Read model (CQRS) alimentado por eventos

## Status

Proposto — 2026-11-29. Passa a aceito com a aprovação
do PR do Desafio 6, conforme o [ADR 0000](0000-registro-de-decisoes.md).

## Contexto

O painel da tela inicial mostra reservas por status, por setor e os
recursos mais reservados. Esses dados vêm de dois contextos:

- **Reserva**: status, período e solicitante;
- **Catálogo**: nome, tipo e setor do recurso.

Montar essa tela consultando os dois serviços a cada leitura acopla a
tela à disponibilidade de ambos e repete junções na memória do
navegador. A tela também não deveria pesar sobre o banco que processa
as escritas das reservas.

## Decisão

Separar leitura de escrita com um **read model** em um novo
microsserviço, **Consulta** (`services/consulta`, porta 3003), com
banco próprio (`postgres-consulta`).

1. O contexto de Reserva grava no Outbox, na mesma transação da
   escrita, dois eventos novos:
   - `RESERVA_SOLICITADA`: dados da reserva e uma cópia do nome, tipo
     e setor do recurso, obtidos do Catálogo no momento da solicitação;
   - `RESERVA_STATUS_ALTERADO`: novo status, status anterior e motivo.
2. O publicador passa a usar o exchange `reservamais.eventos`, do tipo
   *topic*, com o tipo do evento como routing key. Cada serviço tem a
   própria fila e liga só os eventos que consome:

   | Fila | Eventos |
   | --- | --- |
   | `reservamais.notificacoes` | `NOTIFICACAO_SOLICITADA` |
   | `reservamais.consulta` | `RESERVA_SOLICITADA`, `RESERVA_STATUS_ALTERADO` |

3. O consumidor da Consulta projeta os eventos na tabela
   `visao_reservas`. A projeção é:
   - **idempotente**: cada evento é registrado em
     `eventos_processados` na mesma transação, e reentregas são
     ignoradas;
   - **tolerante à ordem**: o status só é substituído por um evento
     mais recente, então um evento atrasado não desfaz um status novo.
4. A API da Consulta (`GET /painel`, `GET /reservas` com filtros) lê
   somente o read model. O BFF expõe o painel em `/api/painel`.
5. O read model pode ser **reconstruído** reenviando os eventos
   guardados no Outbox (`scripts/reconstruir-read-model.sh`).

### Por que copiar os dados do recurso no evento

A projeção não chama o Catálogo. Com a cópia no evento, a leitura não
depende de nenhum outro serviço, e o painel continua funcionando com o
Catálogo fora do ar. O custo é que uma mudança de nome do recurso só
aparece nas reservas novas.

### Por que não Event Sourcing completo

O estado da reserva continua sendo a tabela `reservas`. Os eventos do
Outbox servem de histórico suficiente para reconstruir o read model,
sem a complexidade de reconstruir o próprio agregado a partir dos
eventos. Fica registrado como evolução possível.

## Consequências

- O painel é **eventualmente consistente**: uma aprovação aparece
  alguns segundos depois, e a tela mostra o horário da última
  atualização.
- Se a Consulta cair, o resto do sistema continua; o painel mostra
  um aviso e os indicadores usam a lista local de reservas. Os eventos
  ficam na fila e são aplicados quando o serviço volta.
- O Outbox não tem política de retenção, o que permite o replay, mas
  faz a tabela crescer indefinidamente.
- Os testes da projeção estão em
  [projecao.repository.integration.test.ts](../../services/consulta/src/projecao.repository.integration.test.ts).
