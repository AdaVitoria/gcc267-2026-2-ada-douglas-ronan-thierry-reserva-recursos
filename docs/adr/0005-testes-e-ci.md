# 0005 — Estratégia de testes e integração contínua

## Status

Proposto — 2026-11-28

## Contexto

O Reserva+ possui regras de negócio que precisam ser verificadas continuamente, especialmente aquelas relacionadas à disponibilidade dos recursos, aos conflitos de horários e às mudanças de status das reservas.

A evolução do sistema para uma arquitetura distribuída aumenta a necessidade de testes automatizados e mecanismos de controle de qualidade.

## Decisão

Utilizar Vitest para execução dos testes automatizados e GitHub Actions para integração contínua.

A estratégia inicial de testes será dividida em duas categorias:

- Testes unitários: validação isolada das regras de negócio.
- Testes de integração: validação da comunicação entre a camada de persistência e o PostgreSQL.

A implementação inicial possui 24 testes automatizados:

- 15 testes unitários.
- 9 testes de integração.

Os testes de integração utilizam um banco de dados exclusivo, denominado `reservamais_test`, evitando alterações nos dados do ambiente principal.

O pipeline de integração contínua será definido no arquivo `.github/workflows/ci.yml`.

O pipeline executará as seguintes etapas:

1. Configuração do Node.js 24.
2. Inicialização do PostgreSQL 17.
3. Instalação das dependências.
4. Preparação do banco de testes.
5. Verificação estática do código com ESLint.
6. Execução dos testes automatizados.
7. Build de produção da aplicação.

Em caso de falha, o pipeline poderá publicar uma mensagem no Pull Request com informações sobre a etapa que apresentou problemas.

As alterações destinadas à branch principal deverão passar pela revisão da equipe, conforme as regras estabelecidas para o projeto.

A estratégia de testes será ampliada durante a evolução arquitetural, incluindo testes de comunicação entre serviços, mensageria, consistência distribuída e cenários de falha.

A integração com SonarCloud será tratada em uma etapa posterior.

## Consequências

### Positivas

- Identificação antecipada de erros.
- Maior segurança durante alterações no código.
- Validação automática das regras de negócio.
- Isolamento dos dados utilizados nos testes.
- Padronização das verificações entre os integrantes da equipe.
- Maior confiança durante a evolução arquitetural.
- Histórico de execução disponível no GitHub Actions.

### Negativas

- Necessidade de manter os testes atualizados.
- Aumento do tempo de execução do pipeline.
- Necessidade de infraestrutura adicional para os testes de integração.
- Necessidade de ampliar a cobertura conforme novos serviços forem implementados.
