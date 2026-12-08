# 0003 — PostgreSQL para persistência de dados

## Status

Proposto — 2026-11-28

## Contexto

O Reserva+ precisa armazenar permanentemente os recursos institucionais, as solicitações de reserva e as notificações geradas pelo sistema.

A aplicação também precisa garantir a integridade dos dados e oferecer suporte a operações transacionais, especialmente durante o processamento de reservas.

## Decisão

Utilizar PostgreSQL 17 como sistema gerenciador de banco de dados relacional.

A comunicação entre a aplicação Next.js e o PostgreSQL será realizada por meio da biblioteca `pg`, utilizando um pool de conexões.

Inicialmente, os três contextos de negócio compartilham um banco de dados, organizado nas seguintes tabelas:

- `recursos`: informações do catálogo institucional.
- `reservas`: solicitações e estados das reservas.
- `notificacoes`: registros de notificações do sistema.

Os scripts de inicialização serão versionados no diretório `database/`:

- `001-inicial.sql`: criação da estrutura do banco.
- `002-recursos.sql`: cadastro inicial dos recursos institucionais.

O PostgreSQL será executado em um contêiner Docker, com volume persistente para armazenamento dos dados.

Os testes de integração utilizarão um banco separado do ambiente principal.

Durante a futura extração de serviços, a estratégia de persistência será revisada para permitir que cada serviço tenha seu próprio banco de dados.

## Consequências

### Positivas

- Persistência dos dados entre reinicializações.
- Suporte a transações e integridade referencial.
- Utilização de uma tecnologia madura e amplamente adotada.
- Facilidade de execução por meio do Docker.
- Possibilidade de realizar testes de integração com um banco real.
- Suporte à futura implementação de padrões como Transactional Outbox.

### Negativas

- Necessidade de manter um serviço adicional de banco de dados.
- Necessidade de controlar conexões e configurações de ambiente.
- Necessidade de versionar alterações na estrutura do banco.
- Possibilidade de acoplamento entre contextos enquanto compartilharem o mesmo banco.
- A futura separação dos bancos exigirá estratégias de consistência distribuída.
