# Reserva+ — Reserva de Laboratórios e Equipamentos

Projeto Integrador I (GCC267) — turma 2026/2, 14A.

## Sobre o projeto

A reserva de espaços e equipamentos na instituição é descentralizada:
cada setor responsável controla os seus recursos do seu jeito, o que
impede a consulta unificada da disponibilidade e obriga a checagens
pontuais com cada departamento ou secretaria.

O Reserva+ unifica o ponto de entrada por meio de um catálogo único
de recursos institucionais, seus setores responsáveis e suas
solicitações de reserva.

## Funcionalidades

- Painel de visão geral com indicadores de recursos e reservas.
- Catálogo de espaços e equipamentos com pesquisa e filtros.
- Solicitação, aprovação, recusa e cancelamento de reservas.
- Validação de conflitos de horários e disponibilidade.
- Notificações relacionadas às reservas.
- Persistência em bancos PostgreSQL independentes.
- Comunicação síncrona entre serviços via REST.
- Comunicação assíncrona utilizando RabbitMQ.
- Persistência de eventos com Transactional Outbox.
- Consumidor idempotente para prevenção de notificações duplicadas.
- Recuperação automática após indisponibilidade do RabbitMQ.
- Endpoints de verificação da saúde dos serviços.

## Arquitetura

O projeto foi inicialmente desenvolvido como um monólito modular
e evoluiu para uma arquitetura com microsserviços.

Atualmente, o sistema está organizado em três contextos:

| Contexto | Responsabilidade |
| --- | --- |
| Catálogo | Consulta de recursos, disponibilidade e setores responsáveis. |
| Reserva | Solicitações, validações e gerenciamento do ciclo de vida das reservas. |
| Notificação | Processamento e consulta de avisos relacionados às reservas. |

Os contextos de Catálogo e Notificação foram extraídos para
microsserviços independentes.

O contexto de Reserva permanece na aplicação Next.js.

### Diagrama da arquitetura

```mermaid
flowchart TD
    U[Usuário] --> W[Aplicação Web - Next.js]

    W --> R[Contexto de Reserva]
    W -->|REST| C[Microsserviço Catálogo]
    W -->|REST| N[Microsserviço Notificação]

    C --> BC[(PostgreSQL Catálogo)]
    R --> BR[(PostgreSQL Reserva)]
    R -->|Mesma transação| O[Transactional Outbox]

    O -.->|Armazenado no banco| BR
    P[Publicador Outbox] -->|Consulta eventos| BR
    P -->|Publicação confirmada| MQ[RabbitMQ]

    MQ -->|Eventos| N
    N --> I[Consumidor idempotente]
    I --> BN[(PostgreSQL Notificação)]
```

### Serviços e infraestrutura

| Componente | Porta local |
| --- | --- |
| Aplicação Web e Reserva | 3000 |
| Microsserviço Catálogo | 3001 |
| Microsserviço Notificação | 3002 |
| PostgreSQL Reserva | 55432 |
| PostgreSQL Catálogo | 55433 |
| PostgreSQL Notificação | 55434 |
| RabbitMQ AMQP | 5672 |
| RabbitMQ Management | 15672 |

Cada contexto possui seu próprio banco de dados PostgreSQL.

Os contratos REST dos microsserviços são documentados utilizando
OpenAPI 3.0.3.

## Tecnologias

- Next.js
- React
- TypeScript
- Node.js 24 no ambiente Docker e CI
- Express
- PostgreSQL 17
- RabbitMQ 4
- amqplib
- OpenAPI 3.0.3
- Redocly CLI
- Docker e Docker Compose
- Vitest
- ESLint
- GitHub Actions

## Estrutura do repositório

```text
.
├── .github/
│   └── workflows/
│       └── ci.yml
├── database/
│   ├── 001-inicial.sql
│   ├── 002-recursos.sql
│   ├── 003-separacao-catalogo.sql
│   └── 004-outbox.sql
├── docs/
│   ├── adr/
│   ├── equipe.md
│   ├── requisitos.md
│   └── visao-produto.md
├── services/
│   ├── catalogo/
│   │   ├── database/
│   │   ├── src/
│   │   ├── Dockerfile
│   │   ├── openapi.yaml
│   │   └── package.json
│   └── notificacao/
│       ├── database/
│       ├── src/
│       ├── Dockerfile
│       ├── openapi.yaml
│       └── package.json
├── web/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   ├── infra/
│   │   ├── instrumentation.ts
│   │   └── modules/
│   │       ├── catalogo/
│   │       ├── reserva/
│   │       └── notificacao/
│   ├── Dockerfile
│   └── package.json
├── docker-compose.yml
├── LICENSE
└── README.md
```

## Como executar

### Pré-requisitos

- Git.
- Docker com Docker Compose.
- Docker Desktop, quando utilizado no Windows.

Clone o repositório, acesse a pasta raiz e execute:

```bash
docker compose up --build -d
```

O primeiro build pode demorar devido ao download das imagens
e dependências.

### Acessos

- Aplicação Web: http://localhost:3000
- Catálogo: http://localhost:3001/recursos
- Notificação: http://localhost:3002/notificacoes
- RabbitMQ Management: http://localhost:15672

Credenciais locais do RabbitMQ:

- Usuário: reservamais
- Senha: reservamais_dev

As credenciais são destinadas exclusivamente ao ambiente
de desenvolvimento.

### Verificar os containers

```bash
docker compose ps
```

### Consultar os logs

Aplicação Web e publicador Outbox:

```bash
docker compose logs --tail=30 web
```

Microsserviço de Catálogo:

```bash
docker compose logs --tail=30 catalogo
```

Microsserviço de Notificação e consumidor:

```bash
docker compose logs --tail=30 notificacao
```

RabbitMQ:

```bash
docker compose logs --tail=30 rabbitmq
```

### Encerrar a execução

```bash
docker compose down
```

Os volumes permanecem preservados.

Não utilize `docker compose down -v` caso deseje manter
os dados armazenados.

### Inicialização dos bancos

Os scripts SQL inicializam os bancos de dados quando seus
respectivos volumes são criados pela primeira vez.

O Catálogo possui seis recursos de demonstração.

Em ambientes com volumes existentes, novas migrações precisam
ser aplicadas explicitamente.

A migração de ambientes antigos também exige a transferência
dos dados históricos para os bancos dos microsserviços.

## API

### Aplicação Web

| Método | Endpoint | Finalidade |
| --- | --- | --- |
| GET | /api/health | Verificar a saúde da aplicação e do banco. |
| GET | /api/recursos | Consultar os recursos cadastrados. |
| GET | /api/reservas | Consultar as reservas. |
| POST | /api/reservas | Criar uma solicitação de reserva. |
| PATCH | /api/reservas | Atualizar o status de uma reserva. |
| GET | /api/notificacoes | Consultar notificações. |
| PATCH | /api/notificacoes | Marcar uma notificação como lida. |

### Microsserviço Catálogo

| Método | Endpoint | Finalidade |
| --- | --- | --- |
| GET | /health | Verificar a saúde do serviço. |
| GET | /recursos | Listar recursos. |
| GET | /recursos/:id | Consultar um recurso pelo ID. |

Contrato:

[OpenAPI Catálogo](services/catalogo/openapi.yaml)

### Microsserviço Notificação

| Método | Endpoint | Finalidade |
| --- | --- | --- |
| GET | /health | Verificar a saúde do serviço. |
| GET | /notificacoes | Listar notificações. |
| POST | /notificacoes | Registrar uma notificação diretamente. |
| PATCH | /notificacoes | Marcar uma notificação como lida. |

Contrato:

[OpenAPI Notificação](services/notificacao/openapi.yaml)

O fluxo normal de geração de notificações de reservas utiliza
eventos assíncronos pelo RabbitMQ.

## Comunicação assíncrona

A criação ou atualização de uma reserva registra um evento
na tabela outbox_eventos dentro da mesma transação PostgreSQL.

O publicador consulta os eventos pendentes e os envia ao RabbitMQ.

Após a confirmação do broker, o evento é marcado como publicado.

O microsserviço de Notificação consome a mensagem e registra
a notificação em seu próprio banco de dados.

### Transactional Outbox

A tabela Outbox armazena:

- Identificador único do evento (UUID).
- Tipo do evento.
- Identificador da reserva.
- Payload JSON.
- Data de criação.
- Data de publicação.
- Quantidade de tentativas.
- Último erro de publicação.

### RabbitMQ

Fila principal:

```text
reservamais.notificacoes
```

Fila de mensagens inválidas:

```text
reservamais.notificacoes.invalidos
```

Tipo de evento:

```text
NOTIFICACAO_SOLICITADA
```

O publicador utiliza mensagens persistentes e confirmações
de publicação.

O publicador e o consumidor possuem mecanismos de reconexão
automática.

### Consumidor idempotente

Cada evento possui um identificador único.

O banco de Notificação possui um índice de unicidade
sobre a coluna evento_id.

O processamento utiliza:

```sql
INSERT ... ON CONFLICT (evento_id) DO NOTHING
```

Essa estratégia impede que a entrega repetida de um mesmo
evento gere notificações duplicadas.

## Testes e integração contínua

A versão atual possui 27 testes automatizados aprovados
localmente:

- 15 testes unitários.
- 12 testes de integração com PostgreSQL.

Os testes verificam:

- Validação das regras de negócio.
- Criação de reservas.
- Aprovação, recusa e cancelamento.
- Conflitos de horários.
- Persistência de eventos no Outbox.
- Ausência de gravação direta de novas notificações no banco antigo.
- Ausência de evento de aprovação quando existe conflito.

### Executar os testes localmente

Com os containers em execução e Node.js instalado, execute
na pasta raiz do projeto:

```bash
npm --prefix web ci
```

Crie um banco exclusivo de testes, caso ainda não exista:

```bash
docker compose exec -T postgres psql -U reserva -d postgres -c "CREATE DATABASE reservamais_test;"
```

No PowerShell, aplique as migrações:

```powershell
Get-Content .\database\001-inicial.sql -Raw | docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U reserva -d reservamais_test

Get-Content .\database\003-separacao-catalogo.sql -Raw | docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U reserva -d reservamais_test

Get-Content .\database\004-outbox.sql -Raw | docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U reserva -d reservamais_test
```

Configure a conexão com o banco de testes:

```powershell
$env:TEST_DATABASE_URL="postgresql://reserva:reserva_dev@127.0.0.1:55432/reservamais_test"
```

Execute:

```bash
npm --prefix web run lint
npm --prefix web test
npm --prefix web run build
```

Resultado esperado:

```text
Test Files  2 passed (2)
Tests       27 passed (27)
```

Sem a variável TEST_DATABASE_URL, os testes de integração
podem ser ignorados.

Nunca utilize o banco principal para executar testes
de integração.

### GitHub Actions

O workflow está disponível em:

[.github/workflows/ci.yml](.github/workflows/ci.yml)

A integração contínua está configurada para realizar:

- Instalação de dependências.
- Preparação do banco de testes.
- Aplicação das migrações SQL.
- Verificação com ESLint.
- Execução dos testes automatizados.
- Build da aplicação Web.
- Build do microsserviço Catálogo.
- Build do microsserviço Notificação.
- Validação dos contratos OpenAPI.
- Validação da configuração Docker Compose.
- Comentários automáticos em PRs quando houver falhas.

## Testes de recuperação e idempotência

### Cenário 1 — Indisponibilidade do RabbitMQ

Interrompa temporariamente o broker:

```bash
docker compose stop rabbitmq
```

Crie uma reserva pela interface Web.

A reserva deverá ser criada normalmente, mas sua notificação
não será exibida até que o evento seja publicado.

Consulte os eventos:

```bash
docker compose exec -T postgres psql -U reserva -d reservamais -c "SELECT id, agregado_id, publicado_em, tentativas FROM outbox_eventos ORDER BY criado_em DESC;"
```

O novo evento deverá apresentar publicado_em vazio.

Restabeleça o RabbitMQ:

```bash
docker compose start rabbitmq
```

Aguarde a reconexão automática e atualize a interface Web.

Resultado observado durante a validação local:

- Reserva criada durante a falha.
- Evento preservado no Outbox.
- Reconexão automática.
- Evento publicado após a recuperação.
- Notificação exibida sem recriar a reserva.

### Cenário 2 — Idempotência

Em ambiente de desenvolvimento, selecione o UUID de um
evento de teste já publicado.

Consulte a quantidade de notificações associadas ao evento,
substituindo UUID_DO_EVENTO pelo identificador selecionado:

```bash
docker compose exec -T postgres-notificacao psql -U notificacao -d reservamais_notificacao -c "SELECT COUNT(*) FROM notificacoes WHERE evento_id = 'UUID_DO_EVENTO';"
```

Simule uma republicação do mesmo evento:

```bash
docker compose exec -T postgres psql -U reserva -d reservamais -c "UPDATE outbox_eventos SET publicado_em = NULL WHERE id = 'UUID_DO_EVENTO';"
```

Aguarde alguns segundos e consulte novamente a quantidade
de notificações.

Resultado observado:

- Quantidade antes da republicação: 1.
- Quantidade após a republicação: 1.

Consulte os logs:

```bash
docker compose logs --tail=30 notificacao
```

Evidência esperada:

```text
[RabbitMQ] Evento duplicado ignorado: UUID_DO_EVENTO
```

Esse procedimento altera propositalmente a marcação de
publicação de um evento de teste.

Não execute esse procedimento em ambiente de produção.

Os cenários de recuperação e idempotência foram validados
manualmente no ambiente local.

## Evolução do projeto

| Entrega | Objetivo | Situação técnica |
| --- | --- | --- |
| D1 | Fundação do projeto | Implementado |
| D2 | Monólito modular | Implementado |
| D3 | Extração de microsserviços | Validado localmente |
| D4 | Outbox e consumidor idempotente | Validado localmente |
| D5 | SAGA | Planejado |
| D6 | CQRS e Event Sourcing | Planejado |
| D7 | Circuit Breaker e rastreamento | Planejado |
| D8 | Deploy e testes de caos | Planejado |
| E9 | Apresentação final | Planejado |

A situação técnica não representa aprovação formal
das entregas pela disciplina.

## Documentação

- [Visão do produto](docs/visao-produto.md)
- [Requisitos](docs/requisitos.md)
- [Equipe](docs/equipe.md)
- [Registro de decisões arquiteturais](docs/adr/0000-registro-de-decisoes.md)
- [ADR 0006 — Extração de microsserviços](docs/adr/0006-extracao-de-microsservicos.md)
- [ADR 0007 — RabbitMQ e Outbox](docs/adr/0007-rabbitmq-e-outbox.md)
- [ADR 0008 — Consumidor idempotente](docs/adr/0008-consumidor-idempotente.md)

## Limitações atuais

- Ambiente destinado ao desenvolvimento e demonstração acadêmica.
- APIs ainda sem autenticação.
- Publicador Outbox integrado ao processo Next.js.
- Consistência eventual das notificações.
- Ausência de política automatizada de retenção do Outbox.
- Ausência de limite de tentativas para falhas persistentes
  no consumidor.
- Testes de falha do RabbitMQ ainda não automatizados na CI.
- Nova configuração da CI pendente de validação no GitHub.

## Licença

Distribuído sob a licença MIT — ver [LICENSE](LICENSE).
