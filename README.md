# Norte

Norte é um aplicativo web de organização financeira pessoal. Ele junta contas, cartões e investimentos de várias instituições e mostra três números: o saldo consolidado, o quanto já está comprometido nos próximos dias e o quanto sobra para gastar. Não há integração real com Open Finance: as instituições e os dados são fictícios.

O MVP roda de duas formas, com as mesmas telas:

- Modo completo: API NestJS, banco PostgreSQL em Docker e frontend React, tudo na sua máquina.
- Modo demonstração: Só o frontend. As chamadas à API são respondidas no navegador por um service worker (MSW), com os dados em memória. O build é um site estático, sem API e sem banco, que pode ser publicado em qualquer subcaminho.

A especificação está em [`.ai/`](.ai/) e o contexto de arquitetura em `docs/arquitetura/`. O andamento da implementação, as decisões e as pendências estão em [`PROGRESSO.md`](PROGRESSO.md).

## Pré-requisitos

- Node.js 22 e npm 10.
- Docker, só para o modo completo (o banco sobe pelo Docker Compose).

O modo demonstração e todos os comandos de qualidade (lint, tipos, testes e build) rodam sem Docker e sem banco.

## Modo completo

Na raiz do repositório:

```text
npm install
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
npm run db:up
npm run db:migrate
npm run db:seed
npm run dev
```

No PowerShell, troque `cp` por `Copy-Item`. Antes de subir a API, abra `apps/api/.env` e defina `JWT_SECRET` com um texto qualquer do seu ambiente local. Os demais valores dos dois `.env.example` já servem para o ambiente local.

Com tudo no ar:

| Serviço | Endereço                       |
| ------- | ------------------------------ |
| Web     | http://localhost:5173          |
| API     | http://localhost:3100/api/v1   |
| Swagger | http://localhost:3100/api/docs |

O Swagger só liga quando `NODE_ENV` não é `production`.

As datas da carga são relativas ao dia em que o `db:seed` roda. Com o passar dos dias, faturas, parcelas e recorrências saem da janela de 30 dias e os números mudam. Rode `npm run db:reset` antes de cada demonstração: o comando recria o banco e popula de novo. O `db:seed` sozinho também apaga e recria todos os dados, inclusive usuários cadastrados pela tela.

### Credenciais de demonstração

São dados fictícios, só para o ambiente local. As senhas vêm de `packages/fixtures/src/usuarios.ts`.

| Usuário       | E-mail                | Papel           | Espaço            | Plano         | Senha                |
| ------------- | --------------------- | --------------- | ----------------- | ------------- | -------------------- |
| Camila Duarte | camila@norte.example  | Titular         | Espaço de Camila  | Norte+        | `camila-norte-demo`  |
| Rodrigo Pires | rodrigo@norte.example | Titular         | Espaço de Rodrigo | Norte+        | `rodrigo-norte-demo` |
| Letícia Pires | leticia@norte.example | Segundo titular | Espaço de Rodrigo | Norte+        | `leticia-norte-demo` |
| Marcos Leal   | marcos@norte.example  | Titular         | Espaço de Marcos  | Free          | `marcos-norte-demo`  |
| Admin Norte   | admin@norte.example   | Administrador   | Nenhum            | Não se aplica | `admin-norte-demo`   |

No modo demonstração não há senha para digitar: a tela de login tem um botão "Entrar como" para cada usuário.

## Modo demonstração

```text
npm run dev:demo
```

O site abre em http://localhost:5173, sem API e sem banco. Cada carregamento da página recomeça da carga inicial. Cadastros, convites e conexões feitos na aba ficam só na memória dela.

Para gerar o site estático:

```text
npm run build:demo
```

A pasta gerada é `apps/web/dist`. Ela usa caminhos relativos e roteamento por hash, então funciona na raiz de um domínio ou em qualquer subcaminho, como `https://usuario.github.io/norte-mvp/`. O worker do MSW (`mockServiceWorker.js`) sai junto, na raiz da pasta. Nenhum recurso vem de CDN: a fonte Inter é servida com o site.

O workflow em `.github/workflows/ci.yml` publica essa pasta no GitHub Pages a cada push para `main`.

## Roteiro de demonstração

Os valores abaixo valem em qualquer dia, nos dois modos. Entre com cada persona e confira.

### Camila: espaço individual Norte+

1. Painel: saldo consolidado de R$ 36.250,00, comprometido em 30 dias de R$ 1.701,50 e livre para gastar de R$ 1.248,50. O saldo aparece por instituição (Solário R$ 10.300,00, Timbira R$ 650,00, Cumeeira R$ 25.300,00) e por tipo de conta.
2. Alertas: três não lidos. Os dois primeiros são do envelope de Alimentação (70% e 90%). O terceiro é da fatura do Cartão Solário (R$ 1.840,00), que vence fora da janela e é maior que o livre para gastar.
3. Comprometido: fatura de R$ 960,00 do Cartão Timbira, duas parcelas futuras (Notebook R$ 350,00 e Geladeira R$ 189,90) e quatro assinaturas.
4. Envelopes: Alimentação com R$ 736,00 consumidos de R$ 800,00, ou 92%.
5. Conexões: conecte a Carteira Trocado. O saldo consolidado sobe para R$ 36.495,80 e o livre para gastar para R$ 1.494,30. Revogar a conexão devolve os valores anteriores.

### Rodrigo e Letícia: espaço compartilhado Norte+

1. Entre como Rodrigo. Painel: consolidado de R$ 10.870,00, comprometido de R$ 1.635,20 e livre de R$ 4.234,80.
2. Espaço: os dois membros, cada um com o papel dele. Rodrigo é titular e pode convidar e remover. Letícia é segunda titular e não pode.
3. Conexões: cada um só renova ou revoga as conexões que consentiu. Rodrigo não mexe nas de Letícia e ela não mexe na dele.
4. Envelopes: Mercado com R$ 1.314,60 consumidos de R$ 1.200,00, ou 109%, em vermelho.
5. Alertas: quatro, entre eles o envelope de Mercado em 70%, 90% e 100% e o vencimento da fatura do Cartão Timbira ("vence em 2 dias").

### Marcos: espaço individual Free

1. Painel: consolidado de R$ 1.430,30, comprometido de R$ 2.000,10 e livre para gastar de -R$ 569,80, com sinal e em vermelho.
2. Conexões: tente conectar uma terceira instituição. A resposta é o limite do plano Free, com indicação do Norte+.
3. A conexão da Carteira Trocado mostra o aviso de expiração, porque vence em 5 dias.
4. Alertas: um, da fatura do Cartão Solário (R$ 1.489,90).

### Admin Norte

Entra direto na administração e não tem acesso às telas financeiras. Lá estão as métricas (usuários, conexões por instituição e taxa de categorização automática), os usuários com plano e bloqueio, e o cadastro de instituições, categorias e regras de categorização.

### Privacidade e reinício

Em qualquer persona com espaço, a central de privacidade lista os consentimentos, exporta os dados em JSON ou CSV, mostra a trilha de auditoria e permite excluir a conta. Para excluir é preciso digitar `EXCLUIR`.

No modo demonstração, o botão "Reiniciar demonstração", fixo no canto da tela, devolve tudo à carga inicial sem recarregar a página. No modo completo, o equivalente é `npm run db:reset`.

## Comandos

Todos rodam na raiz.

| Comando                  | O que faz                                         |
| ------------------------ | ------------------------------------------------- |
| `npm install`            | Instala as dependências e gera o client do Prisma |
| `npm ci`                 | Instalação limpa a partir do `package-lock.json`  |
| `npm run lint`           | ESLint, sem aviso permitido                       |
| `npm run typecheck`      | Checagem de tipos dos quatro workspaces           |
| `npm test`               | Testes de todos os workspaces                     |
| `npm run build`          | Build dos pacotes, da API e do web                |
| `npm run build:demo`     | Build estático do modo demonstração               |
| `npm run build:packages` | Compila `@norte/domain` e `@norte/fixtures`       |
| `npm run format`         | Prettier                                          |
| `npm run db:up`          | Sobe o banco (`docker compose up -d db`)          |
| `npm run db:migrate`     | Aplica as migrações                               |
| `npm run db:seed`        | Apaga e popula os dados                           |
| `npm run db:reset`       | Recria o banco e popula de novo                   |
| `npm run dev`            | API e web juntos                                  |
| `npm run dev:demo`       | Web no modo demonstração                          |

Testes por workspace:

```text
npm test -w @norte/domain
npm test -w @norte/fixtures
npm test -w @norte/api
npm test -w @norte/web
```

Os pacotes `@norte/domain` e `@norte/fixtures` são compilados para `dist`. Os scripts `dev`, `dev:demo`, `build`, `build:demo`, `typecheck` e `test` já compilam os pacotes antes. Um clone limpo precisa só de `npm ci`, sem `.env` e sem banco, para rodar lint, tipos, testes e builds. Os testes da API usam o Jest em modo ESM e o Node imprime um aviso sobre `--experimental-vm-modules`; o aviso é esperado.

## Portas

| Serviço                                 | Porta                                          |
| --------------------------------------- | ---------------------------------------------- |
| API (`/api/v1`, Swagger em `/api/docs`) | 3100                                           |
| Web (Vite)                              | 5173                                           |
| Banco (PostgreSQL)                      | 5433 no host, mapeada para a 5432 do contêiner |

O Vite usa a 5173 com `strictPort`: se ela estiver ocupada, o comando falha em vez de trocar de porta.

## Estrutura do repositório

| Pasta                | Pacote            | Conteúdo                                                       |
| -------------------- | ----------------- | -------------------------------------------------------------- |
| `apps/api`           | `@norte/api`      | API NestJS com Prisma e PostgreSQL                             |
| `apps/web`           | `@norte/web`      | Frontend React, Vite, Tailwind e MSW                           |
| `packages/domain`    | `@norte/domain`   | Regras de cálculo, datas e contratos da API                    |
| `packages/fixtures`  | `@norte/fixtures` | Carga fictícia e cenários de contrato                          |
| `.ai/`               |                   | Especificação: regras de negócio, arquitetura, stack e padrões |
| `docs/arquitetura/`  |                   | Contexto de arquitetura e modelo de dados                      |
| `.github/workflows/` |                   | Workflow de integração contínua e publicação                   |

Toda regra de cálculo fica em `packages/domain`. A API e os handlers do modo demonstração chamam as mesmas funções.

## Integração contínua

O workflow `.github/workflows/ci.yml` roda `npm ci`, `npm run lint` e `npm test` com Node 22 em todo push e pull request. Em push para `main`, ele também gera `npm run build:demo` e publica `apps/web/dist` no GitHub Pages. Para isso, o repositório precisa ter o Pages configurado com a fonte "GitHub Actions".

## Nomes fictícios

Os nomes de pessoas e de instituições (Banco Solário, Banco Timbira, Carteira Trocado, Corretora Cumeeira) são inventados. Antes de qualquer publicação, confira-os contra empresas e marcas reais e troque os que coincidirem.
