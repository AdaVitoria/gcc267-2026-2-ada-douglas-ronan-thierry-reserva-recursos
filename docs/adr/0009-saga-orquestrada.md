
# ADR 0009 — SAGA orquestrada para aprovação de reservas

## Status

Proposto — 2026-11-29. Passa a aceito com a aprovação
do PR do Desafio 5, conforme o [ADR 0000](0000-registro-de-decisoes.md).

## Contexto

O Reserva+ possui microsserviços independentes, com bancos
de dados separados para Reserva, Catálogo e Notificação.

A aprovação de uma reserva exige a coordenação entre
o contexto de Reserva e o microsserviço de Catálogo.

Como não existe uma transação única entre esses bancos,
falhas de comunicação podem deixar operações parcialmente
concluídas e recursos bloqueados indevidamente.

## Decisão

Adotar o padrão SAGA com orquestração centralizada
no módulo de Reserva.

O fluxo de aprovação consiste em:

1. Registrar o início da SAGA.
2. Solicitar o bloqueio do recurso ao Catálogo.
3. Registrar a confirmação do bloqueio.
4. Confirmar a reserva.
5. Registrar o evento de aprovação no Outbox.
6. Concluir a SAGA.

A confirmação da reserva, o registro do evento no Outbox
e a conclusão da SAGA ocorrem na mesma transação local.

Em caso de falha após o bloqueio, o orquestrador solicita
a liberação do recurso como ação compensatória.

As operações de bloqueio e liberação são idempotentes,
utilizando o identificador único da SAGA.

Um mecanismo de recuperação automática verifica
periodicamente as SAGAs pendentes e realiza novas
tentativas de processamento ou compensação.

### Estados da SAGA

- INICIADA
- RECURSO_BLOQUEADO
- CONCLUIDA
- COMPENSANDO
- COMPENSADA
- FALHA_COMPENSACAO

### Persistência

Foram adicionadas as seguintes tabelas:

- sagas_reserva: histórico e estado das SAGAs.
- bloqueios: controle dos períodos bloqueados.
- bloqueios_compensados: registro das compensações,
  impedindo a criação tardia de bloqueios já compensados.

Cada contexto mantém seus dados no respectivo banco.

### Por que orquestrada e não coreografada

- O fluxo tem só dois participantes e começa com uma decisão humana
  (o aprovador). Um orquestrador deixa a sequência explícita em um
  único arquivo
  ([saga.orchestrator.ts](../../web/src/modules/reserva/saga.orchestrator.ts)),
  fácil de ler, testar e explicar.
- O aprovador precisa de uma resposta imediata: aprovada, recusada
  por conflito ou Catálogo indisponível. Na coreografia, o resultado
  chegaria depois, por evento.
- Os testes substituem o cliente do Catálogo e forçam cada falha
  diretamente no orquestrador.

O custo é o acoplamento: o contexto de Reserva conhece a API do
Catálogo. Ele é aceitável porque essa dependência já existia na
criação da reserva.

## Consequências

### Positivas

- Coordenação explícita das operações distribuídas.
- Recuperação automática após falhas de comunicação.
- Compensação de operações parcialmente concluídas.
- Preservação do histórico das operações.
- Redução do risco de bloqueios indevidos.
- Independência dos bancos de dados.

### Negativas

- Maior complexidade de implementação e manutenção.
- Possibilidade de inconsistência temporária.
- Necessidade de monitorar SAGAs pendentes.
- Dependência de operações compensatórias idempotentes.

## Validação

Foram realizados testes funcionais de:

- Aprovação de reservas.
- Bloqueio de recursos.
- Cancelamento de reservas.
- Liberação de recursos.
- Indisponibilidade controlada do Catálogo.
- Recuperação automática da compensação.

No teste de falha controlada, a reserva 15 foi cancelada
enquanto o Catálogo estava indisponível.

A SAGA registrou FALHA_COMPENSACAO e realizou novas
tentativas automaticamente.

Após o restabelecimento do Catálogo, a SAGA atingiu
o estado COMPENSADA e o bloqueio passou para LIBERADO,
sem intervenção manual nos bancos de dados.

Os testes automatizados de integração da SAGA usam
PostgreSQL real e substituem a comunicação com o Catálogo.
São sete cenários: aprovação, falha depois do bloqueio,
Catálogo fora do ar no bloqueio, falha da própria compensação
com recuperação automática, recuperação após cancelamento,
recusa sem SAGA e registro do correlation-id.

No Catálogo, oito testes cobrem o repositório de bloqueios,
incluindo a idempotência por SAGA e a recusa de um bloqueio
atrasado que chega depois da compensação.

## Limitações atuais

- As tentativas de recuperação utilizam intervalo fixo.
- As mensagens de erro podem acumular informações
  durante sucessivas tentativas.
- Reservas confirmadas antes da introdução da SAGA
  não possuem bloqueios históricos no Catálogo.
- A validação de conflitos no banco de Reserva
  permanece ativa para preservar a compatibilidade.
