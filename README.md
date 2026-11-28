# Reserva+ — Reserva de Laboratórios e Equipamentos

Projeto Integrador I (GCC267) — turma 2026/2, 14A.

## Sobre o projeto

A reserva de espaços e equipamentos na instituição é descentralizada: cada setor responsável controla os seus recursos do seu jeito, o que impede a consulta unificada da disponibilidade e obriga a checagens pontuais com cada departamento ou secretaria.

O Reserva+ unifica o ponto de entrada por meio de um catálogo único de recursos institucionais, seus setores responsáveis e suas solicitações de reserva.

## Funcionalidades

- Painel de visão geral com indicadores de recursos e reservas.
- Catálogo de espaços e equipamentos com pesquisa e filtros.
- Solicitação, aprovação, recusa e cancelamento de reservas.
- Validação de conflitos de horários e disponibilidade.
- Notificações relacionadas às reservas.
- Persistência de dados em PostgreSQL.
- Endpoint de verificação da saúde da aplicação e da conexão com o banco.

## Arquitetura

A versão atual utiliza um monólito modular, organizado em três contextos:

| Contexto | Responsabilidade |
| --- | --- |
| Catálogo | Consulta de recursos, disponibilidade e setores responsáveis. |
| Reserva | Solicitações, validações e gerenciamento do ciclo de vida das reservas. |
| Notificação | Avisos relacionados às operações de reserva. |

A aplicação web e a API são executadas em um contêiner, com o PostgreSQL em outro contêiner. A separação dos módulos prepara o sistema para a evolução arquitetural ao longo da disciplina.

## Tecnologias

- Next.js e TypeScript
- Node.js e npm
- PostgreSQL 17
- Docker e Docker Compose
- Vitest e ESLint
- GitHub Actions

## Estrutura do repositório

```text
.
├── .github/workflows/ci.yml
├── database/
│   ├── 001-inicial.sql
│   └── 002-recursos.sql
├── docs/
│   └── adr/
├── web/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   ├── infra/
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

- Git
- Docker com Docker Compose (Docker Desktop no Windows)

Clone o repositório, acesse a pasta raiz e execute:

```bash
docker compose up --build -d
```

O primeiro build pode demorar devido ao download das imagens e dependências.

Acesse a aplicação em [http://localhost:3000](http://localhost:3000).

Para verificar os contêineres:

```bash
docker compose ps
```

Para consultar os logs da aplicação:

```bash
docker compose logs --tail=30 web
```

Para encerrar a execução, preservando os dados do banco:

```bash
docker compose down
```

Os scripts SQL inicializam as tabelas e os seis recursos de demonstração quando o volume do PostgreSQL é criado pela primeira vez. O ambiente utiliza dados e credenciais de desenvolvimento, não destinados à produção.

## API

| Método | Endpoint | Finalidade |
| --- | --- | --- |
| GET | `/api/health` | Verificar o estado da aplicação e a conexão com o banco. |
| GET | `/api/recursos` | Consultar os recursos cadastrados. |
| GET | `/api/reservas` | Consultar as reservas. |
| GET | `/api/notificacoes` | Consultar as notificações. |

## Testes e integração contínua

O workflow de CI está em [.github/workflows/ci.yml](.github/workflows/ci.yml) e realiza instalação de dependências, verificações de lint, testes automatizados e build.

A versão validada possui 24 testes automatizados:

- 15 testes unitários do serviço de reservas.
- 9 testes de integração com PostgreSQL.

Para executar as verificações localmente, com Node.js e npm instalados:

```bash
cd web
npm ci
npm run lint
npm test
npm run build
```

Os testes de integração exigem a configuração de um banco de testes separado, com o esquema inicializado e a variável de conexão esperada pela suíte. Sem essa configuração, os testes de integração podem ser ignorados. Não utilize o banco principal para executar testes de integração.

## Documentação

- [Visão do produto](docs/visao-produto.md)
- [Requisitos](docs/requisitos.md)
- [Equipe](docs/equipe.md)
- [ADRs](docs/adr/)

## Status

A versão de demonstração do monólito modular possui interface web, API, persistência em PostgreSQL, execução via Docker Compose e testes automatizados integrados à CI. O projeto continua em evolução conforme os desafios da disciplina.

## Licença

Distribuído sob a licença MIT — ver [LICENSE](LICENSE).
