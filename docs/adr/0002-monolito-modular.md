# 0002 — Arquitetura de monólito modular

## Status

Proposto — 2026-11-28

## Contexto

O Reserva+ tem como objetivo centralizar a consulta e a reserva de espaços e equipamentos institucionais, reduzindo a fragmentação das informações entre os setores responsáveis.

O sistema precisa organizar suas responsabilidades de forma clara, permitindo a implementação inicial das funcionalidades e a evolução gradual para uma arquitetura distribuída.

## Decisão

Adotar inicialmente uma arquitetura de monólito modular, utilizando Next.js e TypeScript, organizada em três contextos de negócio:

- **Catálogo:** consulta, pesquisa e disponibilidade dos recursos institucionais.
- **Reserva:** solicitação, validação de conflitos, aprovação, recusa e cancelamento de reservas.
- **Notificação:** registro e disponibilização de notificações relacionadas às operações de reserva.

Os módulos são organizados no diretório `web/src/modules/`.

A aplicação disponibiliza suas funcionalidades por meio de APIs HTTP e utiliza PostgreSQL para persistência dos dados.

Nesta etapa, os contextos compartilham a mesma aplicação e instância de banco de dados.

A separação em serviços independentes será realizada posteriormente, conforme a evolução arquitetural prevista na disciplina.

## Consequências

### Positivas

- Menor complexidade inicial de desenvolvimento e implantação.
- Separação das responsabilidades por contexto de negócio.
- Facilidade para executar e testar a aplicação localmente.
- Menor custo operacional durante a implementação inicial.
- Base para a futura extração de serviços independentes.

### Negativas

- Os contextos compartilham o mesmo processo de execução.
- A aplicação precisa ser implantada como uma única unidade.
- Uma falha no processo pode afetar diferentes módulos.
- O compartilhamento do banco de dados exige cuidado para evitar acoplamento excessivo.
- A futura distribuição dos serviços exigirá contratos de comunicação e estratégias de consistência de dados.
