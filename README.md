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
- SAGA orquestrada para aprovação e compensação de reservas.
- Bloqueio idempotente de recursos e recuperação automática de compensações.
- Read model (CQRS) com o painel de reservas por status e por setor,
  alimentado por eventos e reconstruível por replay.
- Endpoints de verificação da saúde dos serviços.
- Circuit breaker, timeout e retentativas nas chamadas entre
  serviços, com degradação quando uma dependência cai.
- Correlation-id de ponta a ponta e logs estruturados em JSON.

## Arquitetura

O projeto foi inicialmente desenvolvido como um monólito modular
e evoluiu para uma arquitetura com microsserviços.

Atualmente, o sistema está organizado em três contextos:

| Contexto | Responsabilidade |
| --- | --- |
| Catálogo | Consulta de recursos, disponibilidade, setores responsáveis e bloqueios. |
| Reserva | Solicitações, validações e gerenciamento do ciclo de vida das reservas. |
| Notificação | Processamento e consulta de avisos relacionados às reservas. |
| Consulta | Read model (CQRS) com a visão de reservas para o painel. |

Os contextos de Catálogo e Notificação foram extraídos para
microsserviços independentes. O serviço de Consulta mantém o read
model, montado só a partir de eventos.

O contexto de Reserva permanece na aplicação Next.js.

### Diagrama da arquitetura

```mermaid
flowchart TD
    U[Usuário] --> W[Aplicação Web - Next.js]

    W --> R[Contexto de Reserva]
    W -->|REST| C[Microsserviço Catálogo]
    R -->|SAGA: bloquear / liberar período| C
    W -->|REST| N[Microsserviço Notificação]

    C --> BC[(PostgreSQL Catálogo)]
    R --> S[Orquestrador SAGA]
    S -->|REST: bloquear e liberar| C
    S -->|Estado da SAGA| BR
    R --> BR[(PostgreSQL Reserva)]
    R -->|Mesma transação| O[Transactional Outbox]

    O -.->|Armazenado no banco| BR
    P[Publicador Outbox] -->|Consulta eventos| BR
    P -->|Publicação confirmada| MQ[RabbitMQ]

    MQ -->|NOTIFICACAO_SOLICITADA| N
    N --> I[Consumidor idempotente]
    I --> BN[(PostgreSQL Notificação)]

    MQ -->|RESERVA_SOLICITADA / STATUS_ALTERADO| Q[Microsserviço Consulta]
    Q --> BQ[(PostgreSQL Consulta - read model)]
    W -->|REST: painel| Q
```

### Serviços e infraestrutura

| Componente | Porta local |
| --- | --- |
| Aplicação Web e Reserva | 3000 |
| Microsserviço Catálogo | 3001 |
| Microsserviço Notificação | 3002 |
| Microsserviço Consulta (read model) | 3003 |
| PostgreSQL Reserva | 55432 |
| PostgreSQL Catálogo | 55433 |
| PostgreSQL Notificação | 55434 |
| PostgreSQL Consulta | 55435 |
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
- SonarCloud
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
│   ├── 004-outbox.sql
│   ├── 005-saga.sql
│   └── 006-correlacao.sql
├── docs/
│   ├── adr/
│   ├── equipe.md
│   ├── requisitos.md
│   └── visao-produto.md
├── scripts/
│   ├── aplicar-migracoes.sh
│   ├── preparar-testes.sh
│   ├── rastrear.sh
│   ├── reconstruir-read-model.sh
│   └── testar.sh
├── services/
│   ├── catalogo/
│   │   ├── database/
│   │   ├── src/
│   │   ├── Dockerfile
│   │   ├── openapi.yaml
│   │   └── package.json
│   ├── consulta/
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
- Consulta (read model): http://localhost:3003/painel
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

Em ambientes com volumes existentes, aplique as migrações novas
com o script abaixo. Os scripts SQL são idempotentes:

```bash
./scripts/aplicar-migracoes.sh
```

A migração de ambientes antigos também exige a transferência
dos dados históricos para os bancos dos microsserviços.

Para atualizar volumes existentes da D4 para a D5, aplique as
migrações abaixo na pasta raiz, usando PowerShell:

```powershell
Get-Content .\database\005-saga.sql -Raw | docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U reserva -d reservamais
Get-Content .\services\catalogo\database\003-bloqueios.sql -Raw | docker compose exec -T postgres-catalogo psql -v ON_ERROR_STOP=1 -U catalogo -d reservamais_catalogo
Get-Content .\services\catalogo\database\004-compensacoes.sql -Raw | docker compose exec -T postgres-catalogo psql -v ON_ERROR_STOP=1 -U catalogo -d reservamais_catalogo
```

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
| GET | /api/painel | Painel lido do read model (serviço de Consulta). |
| PATCH | /api/notificacoes | Marcar uma notificação como lida. |

### Microsserviço Catálogo

| Método | Endpoint | Finalidade |
| --- | --- | --- |
| GET | /health | Verificar a saúde do serviço. |
| GET | /recursos | Listar recursos. |
| GET | /recursos/:id | Consultar um recurso pelo ID. |
| GET | /recursos/:id/bloqueios | Listar os bloqueios ativos do recurso. |
| POST | /bloqueios | Criar bloqueio idempotente (passo da SAGA). |
| GET | /bloqueios/:sagaId | Consultar bloqueio da SAGA. |
| DELETE | /bloqueios/:sagaId | Liberar bloqueio e registrar compensação. |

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

### Microsserviço Consulta (read model)

| Método | Endpoint | Finalidade |
| --- | --- | --- |
| GET | /health | Verificar a saúde do serviço. |
| GET | /painel | Totais por status, por setor e recursos mais reservados. |
| GET | /reservas | Listar reservas com filtros `status`, `setor` e `recursoId`. |

Contrato:

[OpenAPI Consulta](services/consulta/openapi.yaml)

O fluxo normal de geração de notificações de reservas utiliza
eventos assíncronos pelo RabbitMQ.

## SAGA orquestrada

O contexto de Reserva coordena a aprovação distribuída
([saga.orchestrator.ts](web/src/modules/reserva/saga.orchestrator.ts)).
O Catálogo mantém os bloqueios em seu próprio banco de dados.
A decisão, incluindo por que orquestrada e não coreografada, está no
[ADR 0009](docs/adr/0009-saga-orquestrada.md).

```mermaid
flowchart TD
    A[INICIADA] --> B[Solicitar bloqueio ao Catálogo]
    B -->|Sucesso| C[RECURSO_BLOQUEADO]
    C --> D[Confirmar reserva e registrar Outbox]
    D -->|Transação local concluída| E[CONCLUIDA]
    B -->|Falha| F[COMPENSANDO]
    D -->|Falha sem confirmação local| F
    E -->|Cancelamento| F
    F -->|Liberação confirmada| G[COMPENSADA]
    F -->|Falha de comunicação| H[FALHA_COMPENSACAO]
    H -->|Recuperação automática| F
```

A confirmação da reserva, o evento de aprovação no Outbox e a
conclusão da SAGA são persistidos na mesma transação local.
Se a aprovação falhar após o bloqueio, a compensação solicita a
liberação do recurso e a reserva permanece pendente.

As tabelas `sagas_reserva`, `bloqueios` e `bloqueios_compensados`
preservam o estado das operações. O identificador da SAGA permite
repetir bloqueios e liberações de forma idempotente, sem reativar
bloqueios já compensados.

O recuperador automático, habilitado no Docker Compose por
`SAGA_RECOVERY_ENABLED=true`, verifica operações pendentes em ciclos
com intervalo de 10 segundos. Uma falha na entrega de notificações
é tratada pelo Outbox, sem desfazer uma reserva confirmada.

Para acompanhar as SAGAs:

```bash
docker compose exec -T postgres psql -U reserva -d reservamais -c "SELECT reserva_id, status, tentativas, ultimo_erro FROM sagas_reserva ORDER BY criado_em DESC;"
```

## Read model (CQRS)

O painel da tela inicial combina dados da Reserva (status, período)
e do Catálogo (nome e setor do recurso). Em vez de consultar os dois
serviços a cada leitura, o serviço de Consulta mantém uma visão pronta,
alimentada por eventos. A decisão está no
[ADR 0010](docs/adr/0010-read-model-cqrs.md).

```mermaid
flowchart LR
    R[Reserva] -->|mesma transação| O[(Outbox)]
    O --> P[Publicador]
    P -->|exchange topic reservamais.eventos| MQ[RabbitMQ]
    MQ -->|RESERVA_SOLICITADA / STATUS_ALTERADO| C[Consulta: projeção]
    C --> V[(visao_reservas)]
    T[Tela: painel] -->|GET /api/painel| V
```

- O evento `RESERVA_SOLICITADA` leva uma cópia do nome, tipo e setor do
  recurso. A projeção não chama o Catálogo.
- A projeção é idempotente (tabela `eventos_processados`) e tolerante
  à ordem: um evento atrasado não desfaz um status mais novo.
- O painel é eventualmente consistente e mostra o horário da última
  atualização.

Para reconstruir o read model a partir dos eventos guardados no
Outbox (replay):

```bash
./scripts/reconstruir-read-model.sh
curl http://localhost:3003/painel
```

## Resiliência e rastreamento

A decisão está no [ADR 0011](docs/adr/0011-resiliencia-e-rastreamento.md).

### Circuit breaker, timeout e retentativas

Toda chamada do BFF aos serviços passa por
[http-resiliente.ts](web/src/infra/http-resiliente.ts):

- timeout de 2 s por tentativa;
- até 3 tentativas com espera exponencial, só em operações
  idempotentes;
- um circuit breaker por serviço: abre após 3 falhas seguidas, falha
  na hora enquanto aberto e testa de novo após 15 s.

O estado dos circuitos aparece em http://localhost:3000/api/health.

| Dependência fora | O que o usuário vê |
| --- | --- |
| Catálogo | Lista de recursos da última cópia, com aviso. Criar e aprovar reservas falham com mensagem clara. |
| Notificação | Erro só na central de notificações; reservas continuam. |
| Consulta | Aviso no painel; indicadores calculados com a lista local. |

### Correlation-id

Toda resposta da API traz o cabeçalho `x-correlation-id`. O mesmo id
segue nas chamadas HTTP, no Outbox, nas mensagens do RabbitMQ, nos
consumidores e nas compensações da SAGA. Todos os serviços registram
logs em JSON com esse campo.

Para ver o caminho completo de uma ação:

```bash
curl -s -D - -o /dev/null -X PATCH http://localhost:3000/api/reservas \
  -H "Content-Type: application/json" \
  -d '{"id":"1","status":"CONFIRMADA"}' | grep -i x-correlation-id

./scripts/rastrear.sh <id-exibido>
```

Exemplo de saída para uma aprovação (resumida):

```text
web          SAGA iniciada
catalogo     Requisição concluída  POST /bloqueios  200
web          SAGA: recurso bloqueado no Catálogo
web          SAGA concluída
web          Requisição concluída  PATCH /api/reservas  200
web          Evento publicado  NOTIFICACAO_SOLICITADA
notificacao  Evento processado  NOTIFICACAO_SOLICITADA
web          Evento publicado  RESERVA_STATUS_ALTERADO
consulta     Evento processado  RESERVA_STATUS_ALTERADO
```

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

A versão atual possui 89 testes automatizados, executados
localmente e na CI:

| Onde | Testes | O que provam |
| --- | --- | --- |
| Web — regras de negócio | 15 unitários | Validações e conflitos de horário. |
| Web — repositório de reservas | 12 de integração | Ciclo da reserva e gravação do evento no Outbox na mesma transação. |
| Web — publicador do Outbox | 4 de integração | O evento só é marcado como publicado após a confirmação do broker; sem confirmação, continua pendente e é republicado depois. |
| Web — circuit breaker | 7 unitários | Abre após o limite, falha sem chamar a dependência, meio aberto com uma chamada de teste, fecha ou reabre. |
| Web — retentativas | 4 unitários | Repete até funcionar, desiste no limite, espera exponencial. |
| Web — chamadas entre serviços | 5 unitários | Retry só em operações idempotentes, circuito por serviço, 4xx não conta como falha, correlation-id propagado. |
| Web — correlation-id nas rotas | 4 unitários | Reaproveita ou gera o id, devolve na resposta e registra em JSON. |
| Web — SAGA de aprovação | 7 de integração | Conclusão da SAGA e falhas forçadas com o Catálogo substituído: falha depois do bloqueio, Catálogo fora do ar, compensação que falha e é recuperada, cancelamento e correlation-id. |
| Catálogo — bloqueios | 8 de integração | Períodos sobrepostos são recusados, bloqueio idempotente por SAGA, histórico da liberação e recusa de um bloqueio atrasado depois da compensação. |
| Consulta — validação de eventos | 6 unitários | Só eventos de reserva bem formados alimentam o read model. |
| Consulta — projeção | 6 de integração | Projeção idempotente, tolerante à ordem, painel e filtros. |
| Notificação — validação de eventos | 7 unitários | Mensagens malformadas são rejeitadas. |
| Notificação — consumidor idempotente | 4 de integração | A reentrega do mesmo evento, inclusive simultânea, gera uma única notificação. |

Os testes verificam:

- Validação das regras de negócio.
- Criação de reservas.
- Aprovação, recusa e cancelamento.
- Conflitos de horários.
- Persistência de eventos no Outbox.
- Ausência de gravação direta de novas notificações no banco antigo.
- Ausência de evento de aprovação quando existe conflito.
- Publicação confirmada e republicação após falha do broker.
- Idempotência do consumidor de notificações.
- Conclusão da SAGA, compensação após bloqueio e recuperação de falhas.
- Circuit breaker, retentativas e propagação do correlation-id.
- Projeção do read model e indicadores do painel.

### Executar os testes localmente

Com os containers em execução e Node.js instalado, na pasta raiz:

```bash
npm --prefix web ci
npm --prefix services/catalogo ci
npm --prefix services/notificacao ci
npm --prefix services/consulta ci

./scripts/preparar-testes.sh
./scripts/testar.sh
npm --prefix web run lint
```

O primeiro script recria os bancos `reservamais_test`, `catalogo_test`,
`notificacao_test` e `consulta_test` no PostgreSQL do Compose e aplica
as migrações.
O segundo executa os testes de cada serviço. No Windows, use o
Git Bash.

Resultado esperado:

```text
Web:         Tests  58 passed (58)
Catálogo:    Tests   8 passed (8)
Notificação: Tests  11 passed (11)
Consulta:    Tests  12 passed (12)
```

Sem a variável `TEST_DATABASE_URL`, os testes de integração
são ignorados.

Nunca utilize o banco principal para executar testes
de integração.

### GitHub Actions

O workflow está disponível em:

[.github/workflows/ci.yml](.github/workflows/ci.yml)

A integração contínua está configurada para realizar:

- Instalação de dependências.
- Preparação dos bancos de testes.
- Aplicação das migrações SQL.
- Verificação com ESLint.
- Execução dos testes automatizados da Web, do Catálogo, da Notificação e da Consulta.
- Build da aplicação Web.
- Build do microsserviço Catálogo.
- Build do microsserviço Notificação.
- Build do microsserviço Consulta.
- Validação dos contratos OpenAPI.
- Validação da configuração Docker Compose.
- Comentários automáticos em PRs quando houver falhas.
- Análise de qualidade e cobertura no SonarCloud, configurada em
  [sonar-project.properties](sonar-project.properties). A etapa só é
  executada quando o segredo `SONAR_TOKEN` está cadastrado no repositório.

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

### Cenário 2 — Catálogo fora do ar durante a aprovação (SAGA)

Crie uma reserva pela interface Web e derrube o Catálogo:

```bash
docker compose stop catalogo
```

Tente aprovar a reserva. A tela informa que o Catálogo não respondeu
e a reserva continua pendente. Como a liberação também não pôde ser
feita, a SAGA fica em `FALHA_COMPENSACAO`:

```bash
docker compose exec -T postgres psql -U reserva -d reservamais -c "SELECT reserva_id, status, tentativas FROM sagas_reserva ORDER BY criado_em DESC LIMIT 3;"
```

Religue o Catálogo:

```bash
docker compose start catalogo
```

Em alguns segundos o recuperador automático conclui a compensação e a
SAGA passa para `COMPENSADA` (o recuperador roda a cada 10 s, e o
circuit breaker libera uma nova tentativa ao Catálogo a cada 15 s). Aprove de novo: a reserva é confirmada e
o bloqueio aparece em http://localhost:3001/recursos/1/bloqueios.

Para ver o conflito, crie duas reservas sobrepostas para o mesmo
recurso e aprove as duas: o Catálogo recusa o segundo bloqueio, a SAGA
é compensada e a segunda reserva continua pendente.

### Cenário 3 — Idempotência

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
{"ts":"...","nivel":"info","servico":"notificacao","correlationId":"...","msg":"Evento duplicado ignorado","eventoId":"UUID_DO_EVENTO","tipo":"NOTIFICACAO_SOLICITADA"}
```

Esse procedimento altera propositalmente a marcação de
publicação de um evento de teste.

Não execute esse procedimento em ambiente de produção.

### Cenário 4 — Circuit breaker e degradação

Abra http://localhost:3000 para carregar a lista de recursos e
derrube o Catálogo:

```bash
docker compose stop catalogo
```

Recarregue a página algumas vezes. As primeiras tentativas demoram
cerca de 0,7 s (timeout e retentativas); depois o circuito abre e as
respostas voltam em milissegundos, com a lista salva e um aviso.

```bash
curl -s http://localhost:3000/api/health
docker compose logs --no-log-prefix web | grep "Circuito catalogo"
```

Religue o Catálogo e aguarde 15 s: a próxima chamada fecha o
circuito.

```bash
docker compose start catalogo
```

Os cenários de recuperação e idempotência foram validados
manualmente no ambiente local.

### Cenário 5 — Falha de compensação da SAGA no cancelamento

Em ambiente de desenvolvimento, crie e aprove uma reserva de teste.
Mantenha a página aberta e interrompa o Catálogo:

```bash
docker compose stop catalogo
```

Cancele a reserva pela interface sem recarregar a página. Consulte
os estados, substituindo ID_TESTE pelo ID numérico da reserva:

```bash
docker compose exec -T postgres psql -U reserva -d reservamais -c "SELECT s.reserva_id, s.status AS saga, r.status AS reserva, s.tentativas FROM sagas_reserva s JOIN reservas r ON r.id = s.reserva_id WHERE r.id = ID_TESTE;"
```

A reserva deve estar CANCELADA e a SAGA em FALHA_COMPENSACAO
(ou temporariamente COMPENSANDO durante uma tentativa).

Restabeleça o serviço:

```bash
docker compose start catalogo
```

Aguarde a recuperação e repita a consulta anterior. Confira também
se o bloqueio foi liberado:

```bash
docker compose exec -T postgres-catalogo psql -U catalogo -d reservamais_catalogo -c "SELECT reserva_id, status, liberado_em FROM bloqueios WHERE reserva_id = ID_TESTE;"
```

Na validação local, a reserva 15 permaneceu CANCELADA, a SAGA
passou de FALHA_COMPENSACAO para COMPENSADA e o bloqueio ficou
LIBERADO. A recuperação ocorreu sem alterações manuais nos bancos.

## Evolução do projeto

| Entrega | Objetivo | Situação técnica |
| --- | --- | --- |
| D1 | Fundação do projeto | Implementado |
| D2 | Monólito modular | Implementado |
| D3 | Extração de microsserviços | Implementado |
| D4 | Outbox e consumidor idempotente | Implementado, com testes na CI |
| D5 | SAGA | Implementado, com testes que forçam as falhas |
| D6 | CQRS e Event Sourcing | Read model implementado, com replay a partir do Outbox |
| D7 | Circuit Breaker e rastreamento | Implementado, com testes e roteiro de falha |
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
- [ADR 0009 — SAGA orquestrada](docs/adr/0009-saga-orquestrada.md)
- [ADR 0010 — Read model (CQRS)](docs/adr/0010-read-model-cqrs.md)
- [ADR 0011 — Resiliência e rastreamento](docs/adr/0011-resiliencia-e-rastreamento.md)

## Limitações atuais

- Ambiente destinado ao desenvolvimento e demonstração acadêmica.
- APIs ainda sem autenticação.
- Publicador Outbox integrado ao processo Next.js.
- Consistência eventual das notificações.
- Ausência de política automatizada de retenção do Outbox.
- Ausência de limite de tentativas para falhas persistentes
  no consumidor.
- Falha do RabbitMQ testada na CI com canal simulado; o cenário
  com o broker real ainda é validado manualmente.
- O banco da Reserva ainda mantém as tabelas legadas `recursos`
  e `notificacoes` da fase de monólito, usadas apenas pelos testes;
  a remoção fica para uma migração futura.
- Recuperação da SAGA com intervalo fixo e mensagens de erro acumuladas.
- Reservas confirmadas antes da SAGA não possuem bloqueios históricos
  no Catálogo; a validação local de conflitos permanece ativa.
- Testes automatizados da SAGA simulam a comunicação com o Catálogo;
  a falha real foi validada manualmente.

## Licença

Distribuído sob a licença MIT — ver [LICENSE](LICENSE).