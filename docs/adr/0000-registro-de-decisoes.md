
# 0000 — Registro de decisões arquiteturais (ADR)

## Status

Aceito — 2026-08-27

## Contexto

Ao longo do semestre a equipe vai tomar decisões arquiteturais
(escolha de stack, divisão de contextos, estratégia de deploy,
etc.) que afetam o projeto como um todo. Sem um registro, essas
decisões — e principalmente o *motivo* por trás delas — se perdem,
e a equipe (ou quem entra depois) acaba repetindo discussões
já resolvidas.

## Decisão

A equipe vai registrar toda decisão arquitetural relevante como
um ADR (Architecture Decision Record) em `docs/adr/`, numerado
sequencialmente (`0001-titulo-curto.md`, `0002-...`), seguindo
o formato:

- **Status** — proposto, aceito, rejeitado ou substituído
  (indicar por qual ADR), com a data.
- **Contexto** — o problema ou a força que motivou a decisão.
- **Decisão** — o que foi decidido.
- **Consequências** — o que fica mais fácil e o que fica mais
  difícil por causa disso.

Uma decisão é "arquitetural" quando muda a estrutura do sistema,
uma dependência externa, um contrato entre contextos, ou é cara
de reverter depois. Escolhas de implementação local não precisam
de ADR.

O ADR entra por PR e é aceito na revisão dele, com a mesma
aprovação exigida para qualquer mudança. Este documento segue
o formato que institui.

## Consequências

- Toda decisão relevante fica rastreável e com o motivo
  documentado, reduzindo dependência de memória individual.
- Decisões supersedidas não são apagadas: um novo ADR referencia
  o antigo e marca seu status como substituído.
- Cada migração de arquitetura prevista para o semestre vira
  um ADR que substitui o anterior. A comparação entre os estilos
  fica registrada, e não apenas vivida.
- Adiciona um pequeno custo de disciplina: antes de mudar algo
  estrutural, escrever o ADR.

## Índice de decisões arquiteturais

| ADR | Decisão | Situação |
|---|---|---|
| [0000](0000-registro-de-decisoes.md) | Registro de decisões arquiteturais | Aceito |
| [0001](0001-nextjs-no-front-end.md) | Next.js no front-end | Aceito |
| [0002](0002-monolito-modular.md) | Monólito modular | Arquitetura inicial |
| [0003](0003-postgresql.md) | PostgreSQL | Aceito |
| [0004](0004-docker-compose.md) | Docker Compose | Aceito |
| [0005](0005-testes-e-ci.md) | Testes automatizados e CI | Aceito |
| [0006](0006-extracao-de-microsservicos.md) | Extração de microsserviços | Proposto — em revisão no PR do Desafio 4 |
| [0007](0007-rabbitmq-e-outbox.md) | RabbitMQ e Transactional Outbox | Proposto — em revisão no PR do Desafio 4 |
| [0008](0008-consumidor-idempotente.md) | Consumidor idempotente | Proposto — em revisão no PR do Desafio 4 |
| [0009](0009-saga-orquestrada.md) | SAGA orquestrada para aprovação de reservas | Proposto — em revisão no PR do Desafio 5 |
| [0010](0010-read-model-cqrs.md) | Read model (CQRS) alimentado por eventos | Proposto — em revisão no PR do Desafio 6 |
| [0011](0011-resiliencia-e-rastreamento.md) | Circuit breaker, retentativas e correlation-id | Proposto — em revisão no PR do Desafio 7 |

## Evolução arquitetural do Reserva+

### D1 — Fundação do projeto

- Definição da stack tecnológica.
- Organização do repositório.
- Configuração da integração contínua.
- Registro das decisões arquiteturais.

### D2 — Monólito modular

- Contexto de Catálogo.
- Contexto de Reserva.
- Contexto de Notificação.
- Persistência com PostgreSQL.
- Testes automatizados.

### D3 — Extração de microsserviços

- Microsserviço de Catálogo.
- Microsserviço de Notificação.
- Bancos de dados independentes.
- Contratos OpenAPI.
- Comunicação síncrona via REST.

### D4 — Comunicação assíncrona

- RabbitMQ.
- Transactional Outbox.
- Publicador automático de eventos.
- Consumidor idempotente.
- Recuperação após falhas.
- Prevenção de notificações duplicadas.
- 41 testes automatizados executados na CI, incluindo os que provam
  o Outbox e a idempotência do consumidor.

### D5 — Transações distribuídas com SAGA

- SAGA com orquestração centralizada no contexto de Reserva.
- Persistência dos estados da SAGA no PostgreSQL.
- Bloqueio de recursos no microsserviço de Catálogo.
- Operações de bloqueio e liberação idempotentes.
- Compensação de operações parcialmente concluídas.
- Recuperação automática de SAGAs pendentes.
- Integração entre SAGA e Transactional Outbox.
- Simulação de indisponibilidade do Catálogo.
- Validação da recuperação após falhas de comunicação.
- Atualização do contrato OpenAPI do Catálogo.
- Inclusão da migration da SAGA na integração contínua.
- Testes que forçam a falha no bloqueio, na confirmação e na própria
  compensação.

### D6 — CQRS

- Microsserviço de Consulta com read model próprio.
- Exchange topic com uma fila por serviço consumidor.
- Projeção idempotente e tolerante à ordem dos eventos.
- Reconstrução do read model por replay do Outbox.

### D7 — Resiliência e observabilidade

- Circuit breaker por dependência, timeout e retentativas.
- Degradação com a última lista de recursos.
- Correlation-id do HTTP ao RabbitMQ e logs em JSON.

As decisões anteriores permanecem registradas para preservar
o histórico da evolução arquitetural do projeto.
