# ADR 0006 — Extração de microsserviços

## Status

Proposto — 2026-11-29. Passa a aceito com a aprovação
do PR do Desafio 4, conforme o [ADR 0000](0000-registro-de-decisoes.md).

## Contexto

O Reserva+ foi inicialmente desenvolvido como um monólito modular,
organizado em três contextos de negócio: Catálogo, Reserva e
Notificação.

Com a evolução do projeto, surgiu a necessidade de reduzir o
acoplamento entre os contextos e permitir que determinados
componentes fossem executados de maneira independente.

## Decisão

Extrair os contextos de Catálogo e Notificação para microsserviços
independentes, mantendo o contexto de Reserva na aplicação Next.js.

Os microsserviços utilizam Node.js, TypeScript e Express.

Cada contexto possui seu próprio banco de dados PostgreSQL:

| Contexto | Banco de dados | Porta HTTP |
|---|---|---|
| Reserva | reservamais | 3000 |
| Catálogo | reservamais_catalogo | 3001 |
| Notificação | reservamais_notificacao | 3002 |

A comunicação síncrona entre a aplicação Web e os microsserviços
ocorre por meio de APIs REST.

Os contratos das APIs são documentados utilizando OpenAPI 3.0.3.

A infraestrutura é executada utilizando Docker Compose.

As dependências diretas entre bancos de dados foram removidas.
As tabelas legadas foram preservadas para manter os dados históricos.

## Consequências

### Positivas

- Redução do acoplamento entre os contextos.
- Independência dos bancos de dados.
- Possibilidade de evolução independente dos microsserviços.
- Contratos de comunicação documentados.
- Melhor isolamento de falhas.
- Possibilidade de escalabilidade independente.

### Negativas

- Maior complexidade operacional.
- Necessidade de comunicação pela rede.
- Possibilidade de indisponibilidade parcial do sistema.
- Necessidade de monitoramento e tratamento de falhas distribuídas.
- Maior complexidade na consistência dos dados.

## Validação

- Microsserviços executados em containers independentes.
- Bancos PostgreSQL separados por contexto.
- Contratos OpenAPI validados com Redocly.
- Consulta de recursos realizada pelo microsserviço de Catálogo.
- Consulta de notificações realizada pelo microsserviço de Notificação.
- Indisponibilidade controlada do Catálogo testada.
- Fluxo de criação de reservas validado pela interface Web.
