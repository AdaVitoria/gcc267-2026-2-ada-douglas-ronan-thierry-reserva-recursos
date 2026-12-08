# 0004 — Docker e Docker Compose para execução da aplicação

## Status

Proposto — 2026-11-28

## Contexto

O Reserva+ precisa oferecer um ambiente de execução padronizado, permitindo que todos os integrantes da equipe executem o sistema sem depender de configurações individuais complexas.

A aplicação utiliza Next.js, Node.js e PostgreSQL, tornando necessário organizar suas dependências e configurações de execução.

## Decisão

Utilizar Docker e Docker Compose para empacotar e executar a aplicação e suas dependências.

Inicialmente, o ambiente será composto por dois serviços:

- `web`: aplicação Reserva+ desenvolvida com Next.js.
- `postgres`: banco de dados PostgreSQL 17.

A imagem da aplicação será construída a partir do arquivo `web/Dockerfile`, utilizando múltiplos estágios de construção.

O arquivo `docker-compose.yml`, localizado na raiz do repositório, será responsável pela configuração e execução dos serviços.

O ambiente utilizará:

- Volume persistente para os dados do PostgreSQL.
- Verificação de saúde do banco de dados.
- Comunicação entre os contêineres pela rede do Docker.
- Variáveis de ambiente para configuração da aplicação.
- Scripts SQL para criação das tabelas e cadastro inicial dos recursos em bancos novos.
- Porta 3000 para acesso à aplicação web.
- Porta 55432 para acesso local ao PostgreSQL.

A execução do ambiente será realizada com o comando:

```bash
docker compose up --build -d
```

A aplicação disponibilizará o endpoint `/api/health` para verificar seu estado de funcionamento e a conectividade com o banco de dados.

As credenciais utilizadas no ambiente de desenvolvimento não deverão ser reutilizadas em produção.

Durante a evolução para uma arquitetura distribuída, novos serviços e componentes de infraestrutura serão adicionados ao Docker Compose.

## Consequências

### Positivas

- Padronização do ambiente entre os integrantes da equipe.
- Redução de problemas relacionados às dependências locais.
- Facilidade de instalação e execução do projeto.
- Isolamento entre aplicação e banco de dados.
- Persistência dos dados entre reinicializações dos contêineres.
- Facilidade para reproduzir o ambiente durante a avaliação.
- Preparação para a futura arquitetura distribuída.

### Negativas

- Necessidade de instalar e executar o Docker.
- Maior consumo de memória e armazenamento.
- A primeira construção das imagens pode ser demorada.
- Necessidade de manter os arquivos de configuração atualizados.
- Necessidade de gerenciar volumes, redes e variáveis de ambiente.
