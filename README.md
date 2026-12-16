# Norte

Aplicativo web de organização financeira pessoal. O MVP roda de duas formas com as mesmas telas: o modo completo, com API NestJS e PostgreSQL local, e o modo demonstração, só com o frontend e dados fictícios. Não há integração real com Open Finance.

A especificação está em `.ai/` e o contexto de arquitetura em `docs/arquitetura/`. O andamento da implementação está em `PROGRESSO.md`.

## Pré-requisitos

- Node.js 22 e npm 10
- Docker, para o banco no modo completo

## Estrutura

| Pasta               | Pacote            | Conteúdo                             |
| ------------------- | ----------------- | ------------------------------------ |
| `apps/api`          | `@norte/api`      | API NestJS                           |
| `apps/web`          | `@norte/web`      | Frontend React                       |
| `packages/domain`   | `@norte/domain`   | Regras de cálculo, datas e contratos |
| `packages/fixtures` | `@norte/fixtures` | Carga fictícia                       |

## Comandos

Todos rodam na raiz.

```text
npm install          instala as dependências
npm run lint         lint, sem aviso
npm run typecheck    checagem de tipos dos quatro workspaces
npm test             testes de todos os workspaces
npm run build        build dos pacotes, da API e do web
npm run db:up        sobe o banco
npm run db:migrate   aplica as migrações
npm run db:seed      popula os dados
npm run db:reset     recria o banco e popula de novo
npm run dev          API e web juntos
npm run dev:demo     modo demonstração, sem API e sem banco
npm run build:demo   build estático do modo demonstração
```

Os pacotes `@norte/domain` e `@norte/fixtures` são compilados para `dist`. Os scripts `dev`, `build`, `typecheck` e `test` já compilam os pacotes antes. Depois de mexer neles, rode `npm run build:packages` para o que roda fora desses scripts.

As variáveis de ambiente de cada app estão em `.env.example`. Copie o arquivo para `.env` antes de rodar.

## Portas

| Serviço                                 | Porta                                          |
| --------------------------------------- | ---------------------------------------------- |
| API (`/api/v1`, Swagger em `/api/docs`) | 3100                                           |
| Web (Vite)                              | 5173                                           |
| Banco (PostgreSQL)                      | 5433 no host, mapeada para a 5432 do contêiner |
