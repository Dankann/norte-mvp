# Progresso da implementação do Norte

## Estado das etapas

| Etapa | Estado |
|---|---|
| 1. Esqueleto do monorepo | Concluída, aguardando revisão e commit |
| 2. `packages/domain` | Não iniciada |
| 3. `packages/fixtures` | Não iniciada |
| 4. Base da API | Não iniciada |
| 5. Recursos da API | Não iniciada |
| 6. Base do frontend | Não iniciada |
| 7. Telas | Não iniciada |
| 8. Modo demonstração | Não iniciada |
| 9. Fechamento | Não iniciada |

## Etapa 1: esqueleto do monorepo

### O que foi entregue

- `package.json` da raiz com os workspaces `apps/*` e `packages/*` e os scripts `db:up`, `db:migrate`, `db:seed`, `db:reset`, `dev`, `dev:demo`, `build`, `build:demo`, `build:packages`, `lint`, `typecheck`, `test` e `format`.
- `tsconfig.base.json` em modo `strict`, `eslint.config.js` (typescript-eslint, `no-explicit-any` como erro, eslint-plugin-react-hooks em `apps/web`), Prettier com largura 100, `.gitignore`, `docker-compose.yml` só com o serviço `db` (postgres:17), `.env.example` em `apps/api` e `apps/web`, README curto.
- Quatro workspaces com `package.json`, `tsconfig` e ponto de entrada mínimo: `@norte/api`, `@norte/web`, `@norte/domain`, `@norte/fixtures`. As dependências de `tech-stack.md` estão instaladas no workspace certo e o `package-lock.json` fixa as versões.
- Prova de consumo dos pacotes compartilhados: cada ponto de entrada importa um símbolo de `@norte/domain` e um valor de um JSON de `@norte/fixtures` (`src/instituicoes/exemplo.json`). Há um teste mínimo em cada workspace. Esses símbolos e o JSON de exemplo são provisórios e saem nas etapas 2 e 3.
- `scripts/limpar.mjs`, que apaga `dist` antes de cada build, sem depender de `rimraf`.

### Comandos de verificação e resultado

Executados na raiz, depois de uma cópia limpa do repositório (sem `node_modules` nem `dist`) e `npm ci`.

| Comando | Resultado |
|---|---|
| `npm ci` | Passou, sem erro de peer |
| `npm run lint` | Passou, 0 erros e 0 avisos |
| `npm run typecheck` | Passou nos quatro workspaces |
| `npm test` | Passou: domain 1, fixtures 1, api 1 (Jest), web 1 |
| `npm run build` | Passou: pacotes, API (`tsc`) e web (Vite) |
| `node dist/main.js` em `apps/api` | Sobe sem banco, loga a carga e fica ouvindo na porta 3000 |
| `npm run db:seed` (`tsx prisma/seed.ts`) | Importa os dois pacotes e imprime a carga |
| `npm run build:demo` | Passou, `base` relativo no `index.html` |
| `docker compose config` | Válido |

### Decisões

**TypeScript 6 em todos os workspaces.** Resolve o bloqueio descrito nas dificuldades. A decisão está registrada em `.ai/tech-stack.md`.

**Tudo em ESM, e os pacotes compartilhados compilados para `dist`.**

- O NestJS 12 só publica pacotes ESM. Em um projeto CommonJS, o Jest 30 só os carrega no Node 24.9 ou mais novo, e o projeto usa o Node 22. Por isso `apps/api` é ESM (`"type": "module"`, `module` e `moduleResolution` `nodenext`, imports relativos com `.js`).
- Os pacotes `@norte/domain` e `@norte/fixtures` também são ESM puro, compilados com `tsc` para `dist` e expostos por `exports` (`types` e `default`). Eles seguem `nodenext`, então os imports relativos levam `.js` e o JSON é importado com `with { type: 'json' }`. O `tsc` copia o JSON para `dist`.
- A API roda no Node com `node dist/main.js`, porque `emitDecoratorMetadata` exige `tsc`. O Jest roda em modo ESM, com `node --experimental-vm-modules` e `ts-jest` com `useESM`. O `tsx` executa o seed. O Vite, o Vitest e o `tsc` do web consomem o mesmo `dist` sem configuração extra.
- Por isso `typecheck`, `test`, `build` e `dev` rodam `build:packages` antes. Um clone limpo precisa só de `npm ci`.
- `lint` não depende do `dist`, porque as regras do typescript-eslint não usam informação de tipos.
- Alternativas descartadas: build duplo (CommonJS e ESM) não resolve o Jest, que não carrega o Nest 12 em CommonJS no Node 22. Apontar os pacotes para o código-fonte `.ts` obrigaria a API a rodar com `tsx`, sem metadados de decorators.

**Pacotes de apoio fora das tabelas de `tech-stack.md`**, todos exigidos pelas versões decididas:

| Pacote | Workspace | Motivo |
|---|---|---|
| `@prisma/adapter-pg` 7 | api | O Prisma 7 exige driver adapter para o PostgreSQL |
| `reflect-metadata`, `rxjs` | api | Dependências diretas do NestJS |
| `@nestjs/testing` 12 | api | Módulos de teste do Nest |
| `@testing-library/dom` | web | Peer obrigatório do `@testing-library/react` |
| `@types/node`, `@types/jest`, `@types/express`, `@types/react`, `@types/react-dom` | api, web e raiz | Tipos |

Não foi instalado `@nestjs/cli`: o build usa `tsc` direto. `pg` não foi instalado, porque o adapter o traz.

**Outras escolhas.**

- `react-router@7`, `prisma@7` e `@prisma/client@7` com a versão maior explícita, porque o `latest` dos dois aponta para a linha seguinte.
- `db:migrate` roda `prisma migrate dev`. `db:reset` roda `prisma migrate reset --force --skip-seed` e depois `db:seed`, porque o Prisma 7 não roda o seed sozinho. Ambos só funcionam depois da etapa 4, que cria o schema e o `prisma.config.ts`.
- O `dev` da API compila com `tsc --watch` e reinicia com `node --watch`.
- O modo demonstração usa `vite --mode demo` e o arquivo `.env.demo` (só `VITE_MODO=demo`, sem segredo). O `base` do Vite é relativo nesse modo.
- `TIME-LOG.md` é arquivo local de outra ferramenta e está no `.gitignore`.

### Dificuldades

**Bloqueio do TypeScript 7.** Conferência feita em 2026-12-15, com Node 22.19.0 e npm 10.9.3, em uma pasta temporária fora do repositório.

O TypeScript 7.0.2 é o compilador nativo e o pacote `typescript` deixou de expor a API de compilador em JavaScript: `require('typescript')` devolve só `version` e `versionMajorMinor`. Dois pacotes de apoio da stack dependem dessa API.

| Pacote | Versão (última estável) | `peerDependencies.typescript` | O que acontece com TypeScript 7 |
|---|---|---|---|
| `typescript-eslint` | 8.76.0 | `>=4.8.4 <6.1.0` | `npm install` falha com `ERESOLVE`. Forçando a instalação, o ESLint aborta com `Error: typescript-eslint does not support TS 7.0.` |
| `ts-jest` | 29.4.15 | `>=4.3 <7` | Forçando a instalação, o Jest falha em toda suíte: `The TypeScript compiler "typescript" (version 7.0.2) does not expose the JavaScript compiler API required by ts-jest.` |
| `@nestjs/swagger` | 12.1.3 | `^5.5.0 \|\| ^6.0.0` | Conflito de peer na instalação. O comportamento em execução não foi testado |

Comandos e resultados:

```text
npm install -D typescript@7 eslint typescript-eslint ts-jest jest@30 @nestjs/swagger@12 @nestjs/common@12 @nestjs/core@12
  npm error code ERESOLVE
  npm error peer typescript@">=4.8.4 <6.1.0" from typescript-eslint@8.76.0

npm install -D --legacy-peer-deps typescript@7 eslint typescript-eslint ts-jest jest@30 @types/jest
npx tsc --version        -> Version 7.0.2
npx eslint a.ts          -> Error: typescript-eslint does not support TS 7.0.
npx jest                 -> Test suite failed to run (mensagem do ts-jest acima)
```

As versões de pré-lançamento não resolvem: `typescript-eslint@canary` (8.76.1-alpha.12) tem o mesmo limite `<6.1.0`, e o `ts-jest` não tem versão 30.

Os demais pacotes aceitam as versões decididas pelos intervalos de peer: Prisma 7.10.1 (`typescript >=5.4.0`), MSW 3.0.11 (`typescript >=5.9.x`, `vite >=6`), Vitest 5.1.2 (`vite ^8`), `@vitejs/plugin-react` 6.3.1, `@tailwindcss/vite` 4.3.5, NestJS 12.7.0, `@nestjs/jwt` 12.0.5 e `@nestjs/schedule` 12.0.4.

Decisão que resolveu o bloqueio: TypeScript 6 em todos os workspaces, registrada em `.ai/tech-stack.md`. Com o TypeScript 6.0.3, `npm install` e `npm ci` terminam sem conflito de peer, e o lint e o Jest funcionam.

**Jest e Nest 12.** O primeiro teste de Jest em CommonJS falhou com `Must use import to load ES Module: @nestjs/common/index.js`. A mensagem do Jest aponta o Node 24.9 como requisito para `require(esm)`. Por isso a API e os pacotes são ESM, como descrito nas decisões. O Jest em modo ESM usa um recurso experimental do Node (`--experimental-vm-modules`) e imprime um aviso na saída dos testes. O aviso vem do Node, não do lint.

**Instalação de workspace novo.** `npm install -w @norte/x pacote` ignora o workspace que ainda não foi ligado ao lock, e avisa só com `no workspace folder present`. Foi preciso rodar `npm install` uma vez antes e repetir a instalação dos pacotes de cada workspace.

## Pendências para as próximas etapas

- A etapa 4 precisa criar `prisma.config.ts` e o `schema.prisma`. Antes, consultar a documentação do Prisma 7 sobre o adapter e a configuração, porque o `db:migrate` e o `db:reset` dependem disso.
- O modo demonstração (etapa 8) precisa gerar `public/mockServiceWorker.js` com o MSW 3.
- Os avisos do Node sobre `--experimental-vm-modules` no Jest continuarão até a API deixar o Jest ou o Node tornar o recurso estável.
