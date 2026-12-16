# Stack do Norte

O que pode ser instalado, em qual versão, e como rodar o projeto. Qualquer pacote fora das tabelas abaixo é proibido até haver uma decisão registrada aqui.

## Regras de versão

- As versões das tabelas são a versão maior decidida. A versão exata fica gravada no `package-lock.json` na primeira instalação e não muda sem decisão.
- Onde a tabela diz "última estável", entra a última versão estável do dia da instalação, também gravada no `package-lock.json`.
- A compatibilidade entre as versões é conferida na primeira instalação. Se um pacote de apoio não suportar uma versão decidida, o agente para e relata. Ele não troca versão por conta própria.
- Node 22 e npm workspaces. Não se usa yarn, pnpm nem bun.

## Raiz do monorepo

| Biblioteca | Versão | Uso |
|---|---|---|
| Node.js | 22 | Runtime da API, dos scripts e do build |
| TypeScript | 6 | Linguagem de todos os workspaces |
| ESLint | última estável | Lint |
| typescript-eslint | última estável | Regras de TypeScript no ESLint |
| eslint-plugin-react-hooks | última estável | Regras de hooks em `apps/web` |
| Prettier | última estável | Formatação, largura de linha 100 |
| concurrently | última estável | Sobe a API e o web juntos no script `dev` |
| PostgreSQL | 17 | Banco, pela imagem do Docker Compose |

O TypeScript fica na linha 6 porque `typescript-eslint`, `ts-jest` e `@nestjs/swagger` ainda não aceitam a 7. Instale `react-router` e `prisma` com a versão maior explícita (`react-router@7`, `prisma@7`), porque a tag `latest` desses pacotes já aponta para a linha seguinte.

## apps/api

| Biblioteca | Versão | Uso |
|---|---|---|
| NestJS (`@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express` e os demais `@nestjs/*`) | 12 | Framework da API, em camadas controller, service e repository |
| `@nestjs/jwt` | 12 | Emissão e verificação do JWT único |
| `@nestjs/schedule` | 12 | Agendador no próprio processo |
| `@nestjs/swagger` | 12 | Swagger em `/api/docs`, fora de produção |
| Prisma (`prisma` e `@prisma/client`) | 7 | ORM e migrações |
| argon2 | 0.45 | Hash de senha com Argon2id |
| class-validator | 0.15 | Validação dos DTOs |
| class-transformer | última estável | Conversão de tipos no `ValidationPipe` |
| Jest | 30 | Testes da API |
| ts-jest | última estável | TypeScript no Jest |
| tsx | última estável | Executa o seed |

A API também depende de `packages/domain` e `packages/fixtures`.

## apps/web

| Biblioteca | Versão | Uso |
|---|---|---|
| React (`react` e `react-dom`) | 19 | Interface |
| Vite | 8 | Servidor de desenvolvimento e build |
| `@vitejs/plugin-react` | última estável | React no Vite |
| Tailwind CSS | 4 | Estilo |
| `@tailwindcss/vite` | última estável | Integração do Tailwind 4 com o Vite |
| Recharts | 3 | Gráficos |
| React Router | 7 | Rotas. Por hash no modo demonstração |
| TanStack Query (`@tanstack/react-query`) | 5 | Estado de servidor e cache das chamadas |
| MSW | 3 | Intercepta as chamadas no navegador no modo demonstração |
| `@fontsource-variable/inter` | última estável | Fonte Inter servida junto com o site |
| Vitest | 5 | Testes |
| `@testing-library/react` | última estável | Testes de componente |
| jsdom | última estável | DOM do Vitest |

O web também depende de `packages/domain` e `packages/fixtures`.

## packages/domain

| Biblioteca | Versão | Uso |
|---|---|---|
| TypeScript | 6 | Funções puras e contratos |
| Vitest | 5 | Testes |

O domínio não tem dependência de execução. Ele não importa Nest, React, Prisma nem `packages/fixtures`.

## packages/fixtures

| Biblioteca | Versão | Uso |
|---|---|---|
| TypeScript | 6 | Carga fictícia tipada |
| Vitest | 5 | Testes dos cenários |

A carga depende só de `packages/domain`, para os tipos e para as contas de data.

## O que é proibido

| Proibido | Use no lugar |
|---|---|
| Redis ou qualquer cache externo | Nada. O MVP não tem cache fora do TanStack Query |
| Filas e mensageria (BullMQ, RabbitMQ, Kafka) | `@nestjs/schedule` no próprio processo |
| Outro ORM ou query builder (TypeORM, Sequelize, Drizzle, Knex) | Prisma |
| Outro banco (MongoDB, SQLite, MySQL) | PostgreSQL 17 |
| Biblioteca de estado global (Redux, Zustand, MobX, Jotai) | TanStack Query e `useState` |
| CSS-in-JS (styled-components, Emotion) e bibliotecas de componentes prontas | Classes do Tailwind |
| Biblioteca de datas (date-fns, dayjs, moment, luxon) | `packages/domain/src/datas.ts` |
| Cliente HTTP adicional (axios) | `fetch`, dentro de `apps/web/src/api` |
| Outra biblioteca de gráficos | Recharts |
| Outra biblioteca de hash de senha (bcrypt) | argon2, com Argon2id |
| Refresh token, MFA, sessão em cookie, Passport | JWT único de 8 horas |
| Microsserviços, GraphQL, WebSocket | Monólito NestJS com REST |
| Integração real com Open Finance ou com qualquer API externa | Carga de `packages/fixtures` |
| Fontes, scripts ou imagens de CDN em tempo de execução | Arquivos servidos junto com o site |
| Serviço de e-mail ou push | Alertas na central do app e link de convite na tela |
| API ou web no Docker Compose | `npm run dev`. O Compose tem só o serviço `db` |
| `ON DELETE CASCADE` no schema | Remoção no service, dentro de uma transação do Prisma |

## Comandos

Todos rodam na raiz do repositório.

| Objetivo | Comando |
|---|---|
| Instalar as dependências | `npm install` |
| Subir o banco | `npm run db:up` (executa `docker compose up -d db`) |
| Aplicar as migrações | `npm run db:migrate` |
| Popular os dados | `npm run db:seed` |
| Recriar o banco e popular de novo | `npm run db:reset` |
| Rodar o modo completo (API e web juntos) | `npm run dev` |
| Rodar o modo demonstração | `npm run dev:demo` |
| Gerar o build do modo demonstração | `npm run build:demo` |
| Lint | `npm run lint` |
| Testes de todos os workspaces | `npm test` |
| Testes de um workspace | `npm test -w packages/domain` |

Primeira execução do modo completo:

```text
npm install
npm run db:up
npm run db:migrate
npm run db:seed
npm run dev
```

Depois disso a API responde em `http://localhost:3100/api/v1`, o Swagger em `http://localhost:3100/api/docs` e o web em `http://localhost:5173`.

O modo demonstração não precisa de banco nem de API: `npm install` e `npm run dev:demo`.

No modo completo os dados envelhecem depois do seed, porque as datas da carga são relativas ao dia em que ele rodou. O README manda rodar `npm run db:reset` antes de uma demonstração. As credenciais dos usuários de demonstração do modo completo ficam no README.

## Variáveis de ambiente

Cada app tem um `.env.example` versionado. O `.env` real não é versionado.

`apps/api/.env`:

| Variável | Valor local | Uso |
|---|---|---|
| `DATABASE_URL` | `postgresql://norte:norte@localhost:5433/norte` | Conexão do Prisma |
| `JWT_SECRET` | um texto qualquer no ambiente local | Assinatura do JWT |
| `PORT` | `3100` | Porta da API |
| `NODE_ENV` | `development` | O Swagger liga quando o valor não é `production` |
| `CORS_ORIGEM` | `http://localhost:5173` | Origem do web aceita pela API |

`apps/web/.env`:

| Variável | Valor local | Uso |
|---|---|---|
| `VITE_MODO` | `completo` ou `demo` | Escolhe o modo de execução. `demo` liga o MSW, o roteador por hash e o `base` relativo |
| `VITE_API_URL` | `http://localhost:3100/api/v1` | Endereço da API no modo completo |

O usuário `norte`, a senha `norte` e o banco `norte` valem só para o ambiente local. O fuso `America/Sao_Paulo` é fixo no código de `datas.ts` e no agendador, e não vem de variável de ambiente.

## Portas

| Serviço | Porta |
|---|---|
| API | 3100 |
| Web (Vite) | 5173 |
| Banco (PostgreSQL) | 5433 no host, mapeada para a 5432 do contêiner |

## Integração contínua

Um único workflow do GitHub Actions:

- em push e em pull request, roda `npm run lint` e `npm test`;
- em push para `main`, gera o build do modo demonstração e o publica no GitHub Pages.

O build publicado é um site estático: sem API, sem banco e sem chamada a serviço externo.

## Pontos em aberto

Nenhum. Os nomes dos scripts e das variáveis de ambiente deste arquivo estão aceitos, e o web chama a API direto, com CORS liberado para a origem em `CORS_ORIGEM`.
