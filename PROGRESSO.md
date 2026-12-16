# Progresso da implementação do Norte

## Estado das etapas

| Etapa | Estado |
|---|---|
| 1. Esqueleto do monorepo | Concluída, commit `ae28979` |
| 2. `packages/domain` | Concluída, commit `2bcc9b8` |
| 3. `packages/fixtures` | Concluída, commit `0dd3619` |
| 4. Base da API | Concluída, commit `ad74d8b`. `npm run db:reset` fica para o usuário rodar no terminal |
| 5. Recursos da API | Código concluído, aceite com banco pendente. Commits `2d6add8`, `36bc49e`, `c96cedc`, `b625510`, `e6647d2` e `e6f0824`. Ver "Aceites com banco pendentes" |
| 6. Base do frontend | Código concluído, aceite com banco pendente. Commits `0a5fd15` e `428d84b`. Ver "Aceites com banco pendentes" da etapa 6 |
| 7. Telas | Commitada. Telas prioritárias em `b8b23fa`, `d6d1c98` e `2349951`; demais telas de `c131a46` a `b308e27`. O fluxo "conectar a quarta instituição da Camila" no modo completo fica pendente por falta de banco; no modo demonstração ele foi conferido na etapa 8 |
| 8. Modo demonstração | Concluída. Commits `8629fd6`, `5b50f3e`, `e30736f`, `bbbeee1`, `396a11a`, `7f5c586` e o deste registro |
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

## Etapa 2: `packages/domain`

### O que foi entregue

Funções puras em `packages/domain/src`, cada uma com teste Vitest ao lado. Nenhuma lê banco, rede ou relógio, com uma exceção: `obterHoje`, que aceita o instante por parâmetro.

| Arquivo | Conteúdo |
|---|---|
| `datas.ts` | Tipos `Data` (`AAAA-MM-DD`), `Mes` (`AAAA-MM`), `Instante` e `Janela`. `obterHoje`, `converterInstanteEmData`, `somarDias`, `somarMeses` (com ajuste para o último dia do mês), `calcularDiferencaEmDias`, `criarJanela`, `estaNaJanela`, `obterMes`, `obterUltimoDiaDoMes`, `listarOcorrenciasDoDia`, `somarMesesAoInstante`, `somarDiasAoInstante`, `calcularDiasAteExpirar`, `verificarInstantePassado`, `validarData`, `validarMes`. Fuso pelo `Intl.DateTimeFormat`, sem biblioteca |
| `dinheiro.ts` | `formatarReais`, `converterDecimalEmCentavos`, `converterCentavosEmDecimal`, `formatarMesPorExtenso` |
| `entradas.ts` | Entradas mínimas dos cálculos: `ContaEntrada`, `FaturaEntrada`, `TransacaoEntrada`, `RecorrenciaEntrada`, `EnvelopeEntrada`, `ConexaoEntrada`, `EstadoFinanceiro` |
| `comprometido.ts` | R8: `calcularComprometido` e as partes (`listarFaturasComprometidas`, `projetarParcelasFuturas`, `listarParcelasComprometidas`, `listarRecorrenciasComprometidas`), `validarDiasComprometido` |
| `livre-para-gastar.ts` | R9: `calcularSaldoConsolidado`, `calcularLivreParaGastar`, `agruparSaldoPorInstituicao`, `agruparSaldoPorTipo`, `listarCartoes`, `contarConexoesDesatualizadas` e `calcularResumo`, que monta `GET /resumo` |
| `envelopes.ts` | R10: `FAIXAS_ENVELOPE`, `calcularConsumoEnvelope`, `calcularPercentualEnvelope`, `verificarFaixaAtingida`, `listarFaixasAtingidas`, `obterMaiorFaixaPorPercentual`, `montarEnvelopeResposta` |
| `alertas.ts` | R10, R11 e R14: `calcularAlertas` devolve `{ tipo, chave, mensagem }` para o upsert. Funções de chave e de mensagem com os textos literais |
| `categorizacao.ts` | R7 e taxa da R13: `normalizarTexto`, `encontrarRegra`, `categorizarDescricao`, `definirCategoriaNaImportacao`, `calcularTaxaCategorizacaoAutomatica` |
| `planos.ts` | R2 e R3: limite de conexões ativas, `permitirNovaConexaoAtiva`, `permitirConvite`, `avaliarAlteracaoUsuarioAdmin` |
| `conexoes.ts` | Escopos (normalizar, gravar, ler, tipos de conta por escopo), expiração e aviso de 15 dias (R6), conexão vencida, e as decisões de conectar, renovar, sincronizar e revogar |
| `espaco.ts` | Primeiro nome, "Espaço de <primeiro nome>", validade de 7 dias do convite, decisões de criar e aceitar convite (R3), remover membro e excluir conta (R15) |
| `acesso.ts` | Senha mínima, validade do token, login de bloqueado, conferência do guard, acesso do administrador |
| `erros.ts` | `Recusa`, mensagens padrão por código, `montarErroResposta` |
| `consultas.ts` | Paginação (`validarPaginacao`, `normalizarPaginacao`, `calcularDeslocamento`, `paginar`) e filtros de `GET /transacoes` |
| `ordenacao.ts` | As ordens de listas de `standards.md`, com colação `pt-BR` |
| `exportacao.ts` | `gerarCsvTransacoes` para `formato=csv` |
| `contratos/` | Enums iguais aos do banco (como listas `as const` e tipos), códigos de erro e status HTTP, corpo de erro, `Paginado<T>`, `TokenPayload` e os tipos de requisição, consulta e resposta de todas as rotas |
| `index.ts` | Exporta tudo |

`src/testes/cenarios.ts` monta os estados de Camila, Rodrigo e Letícia e Marcos com hoje em 2026-12-15, para os testes. Ele fica fora do build (`tsconfig.build.json`).

Os pacotes `fixtures`, `api` e `web` não precisaram de mudança: o único símbolo provisório que eles importavam, `FUSO_HORARIO`, continua exportado por `datas.ts`.

### Comandos de verificação e resultado

| Comando | Resultado |
|---|---|
| `npm test -w @norte/domain` | Passou: 16 arquivos, 259 testes |
| `npm run lint` | Passou, 0 erros e 0 avisos |
| `npm run typecheck` | Passou nos quatro workspaces |
| `npm test` | Passou: domain 259, fixtures 1, api 1 (Jest), web 1 |
| `npx prettier --check .` | Sem diferença |

Os testes cobrem cada exemplo de `business-rules.md`: R7 (os três exemplos), R8 (a tabela de datas, o fim de mês 2027-01-31, a ocorrência dupla e a simples, o total de R$ 1.701,50 da Camila, fatura `PAGA` fora, só a maior `parcela_atual` projeta, parcelada sem `compra_id`), R9 (R$ 1.248,50, -R$ 569,80 e o consolidado com as quebras), R10 (a tabela com limite de R$ 800,00 e o percentual 109), R11 (os três casos), R14 (n igual a 2, 0, 4 e -1, e os textos de 1 dia, 2 dias e hoje), R2, R3, R6 (2026-12-15 mais 6 meses dá 2027-06-15, aviso com 15 dias), a taxa de 75%, os alertas das três personas e as datas de fim de mês, fevereiro bissexto e não bissexto e virada de ano. Nenhum teste depende do dia em que roda.

### Decisões

- Respostas de autenticação. Cadastro, login e aceite de convite devolvem `TokenResposta { token }`. A tela busca o resto em `GET /me`.
- `GET /me`. `MeResposta { usuario, espaco }`, com `espaco` nulo para o administrador. O espaço traz `id`, `nome`, `plano`, `papel` (o papel do usuário) e `criadoEm`.
- Nomes de exibição. Seguem o padrão de `GET /envelopes`: o id e, ao lado, o nome com o nome da entidade (`instituicaoId` e `instituicao`, `usuarioId` e `usuario`, `contaId` e `conta`).
- Conexão. `ConexaoResposta` traz `escopos` como lista, `tipoInstituicao` e quem consentiu (`usuarioId`, `usuario`). A tela calcula o aviso de expiração com `verificarAvisoExpiracao`.
- Convite. `ConviteResposta` traz o `token` também em `GET /espaco`, porque a tela precisa remontar o link.
- Transação. `TransacaoResposta` traz todas as colunas, inclusive `compraId` e `idExterno`, mais conta e instituição.
- Ordem dentro de `/resumo`. `porInstituicao` sai por nome e só com instituições que têm conta somada no consolidado. `porTipo` sai na ordem corrente, poupança e investimento, só com os tipos que têm conta. `cartoes` sai por apelido.
- Itens de `/comprometido`. A descrição da fatura é "Fatura do {apelido}" e a da parcela é "{descrição} ({n}/{total})". A recorrência usa a própria descrição. Cada parte sai em ordem de data.
- Faixa na tela. `obterMaiorFaixaPorPercentual` deriva a faixa do `percentual` que a API devolve. Como o percentual é truncado, o resultado é igual ao da comparação em centavos, e a tela não refaz o consumo.
- Ordem das checagens de `POST /conexoes`. Instituição inativa (409), conexão ativa repetida (409) e só então o limite do plano (403).
- Desempate de regras. Duas regras que casam com a mesma `ordem` desempatam pelo id.
- Taxa de categorização. Percentual inteiro, truncado para baixo, e zero sem transações.
- Mensagens de erro. Há uma mensagem padrão por código e mensagens próprias para cada recusa de regra, para que API e MSW respondam o mesmo texto. As de limite de plano citam o Norte+.
- CSV. Colunas `data,descricao,tipo,valor,categoria,conta,instituicao`, separador vírgula, linhas em CRLF, valor decimal positivo com ponto ("150.00") e o sentido na coluna `tipo`.
- Somar meses a um instante. A soma é feita no calendário de São Paulo, mantendo o horário local, e o resultado volta em UTC.
- Ordenação por nome. `Intl.Collator('pt-BR')`. Para a API e o MSW devolverem a mesma ordem, a API deve ordenar com as funções de `ordenacao.ts` e não pela colação do PostgreSQL.

### Definições que faltaram

Nenhuma trava as próximas etapas. Onde foi preciso escolher, a escolha está acima e no código.

1. Item de `/comprometido` sem nome da conta. `standards.md` define o item como `{ descricao, data, valorCentavos, contaId }` e também diz que toda resposta traz o apelido da conta. O contrato seguiu o formato literal; a tela cruza `contaId` com `GET /contas` se precisar do apelido.
2. Semântica de `q` em `GET /transacoes`. Não está dito se a busca ignora acentos. `filtrarTransacoes` ignora só a caixa, o que o Prisma reproduz com `mode: 'insensitive'`. Ignorar acentos no PostgreSQL pediria a extensão `unaccent`.
3. Métricas do administrador. Não está dito se "usuários" inclui o administrador nem se "conexões por instituição" conta todas as conexões ou só as ativas. O contrato tem `usuarios` e `conexoesPorInstituicao[].quantidade`; a regra de contagem fica para a etapa 5.
4. Revogar conexão já revogada. Sem regra. `avaliarRevogacao` responde 409 `CONFLITO`.
5. Aceite sem token de quem já tem conta. Sem regra para quem envia `{ nome, senha }` com um e-mail já cadastrado. `avaliarAceiteConvite` responde 409 `CONFLITO`.
6. Titular removendo a si mesmo. A rota remove o segundo titular. `avaliarRemocaoMembro` responde 409 se o alvo é o titular.
7. Normalização de e-mail. Não está dito se o e-mail é gravado em minúsculas. O aceite compara sem diferenciar caixa (`normalizarEmail`); gravar sempre normalizado fica como recomendação para a etapa 4.

### Dificuldades

Nenhuma com as versões. O Vitest 5 rodou os testes ESM sem configuração.

## Etapa 3: `packages/fixtures`

### O que foi entregue

| Arquivo | Conteúdo |
|---|---|
| `catalogo.ts` | As quatro instituições, as doze categorias padrão e 41 regras de categorização, com ids fixos. Funções `obterInstituicao`, `obterInstituicaoPorChave` e `obterCategoria` |
| `usuarios.ts` | Os cinco usuários, os três espaços, os membros e os envelopes dos cenários, com ids fixos, e uma senha de demonstração por usuário |
| `instituicoes/*.json` | Um arquivo por instituição (`banco-solario`, `banco-timbira`, `carteira-trocado`, `corretora-cumeeira`), cada um com a carga padrão e os cenários por espaço |
| `resolver-datas.ts` | Tipos da carga crua e da carga resolvida, `resolverDataRelativa`, `obterCargaDaInstituicao` e `listarTransacoesParaSincronizar` |
| `demonstracao.ts` | `listarConexoesDeDemonstracao`, `montarDadosDaConexao`, `montarEstadoDeDemonstracao` e `extrairEstadoFinanceiro`, para o seed, o `POST /conexoes` e o estado em memória do MSW |
| `testes/apoio.ts` | Apoio dos testes (dias de 2027 e 2028, dias de borda, gerador de ids). Fica fora do build |
| `index.ts` | Exporta tudo |

No domínio entraram `obterDiaDoMes` e `limitarDiaAoMesCorrente` em `datas.ts`, com cinco testes. O `JSON` de exemplo e o símbolo provisório saíram. `apps/api` (fonte de dados, seed e o teste do módulo) e `apps/web` (`App.tsx` e o teste) passaram a mostrar a quantidade de instituições do catálogo, com a menor mudança possível.

Os testes da carga (83) conferem:

- por persona, com as funções do domínio: saldo consolidado com as quebras por instituição e por tipo, cartões, comprometido em 30 dias com as três partes item a item, livre para gastar, consumo e percentual do envelope e a lista exata de alertas, com o tipo, a faixa e a fatura de origem. Cada persona roda com hoje em todos os 731 dias de 2027 e 2028 e em 16 dias de borda (dia 1, dias 28, 29, 30 e 31, fevereiro, virada de ano e 2026-12-15), sempre com os mesmos valores;
- a próxima parcela de Notebook, Geladeira, Sofá e Celular dentro da faixa da tabela e a seguinte depois de hoje + 38, em todos esses dias;
- em 2026-12-15, as datas da tabela da R8 (vencimentos em 2026-12-27 e 2027-01-19, Notebook 4/10 em 2026-11-30 com a parcela 5 em 2026-12-30) e a mensagem de vencimento "vence em 2 dias";
- a Carteira Trocado de Marcos com 5 dias até expirar e o aviso ligado, e a terceira conexão recusada com `LIMITE_PLANO`;
- o formato de cada arquivo, a ausência de data absoluta, `idExterno` único por conta, saldo de cartão igual à fatura `ABERTA`, recorrências de cenário com `diasAPartirDeHoje` de 3 a 27, parcelas de uma compra coerentes e sem lacuna;
- a categoria de toda descrição pela R7 com as regras do catálogo, e a saída de Outros sem regra que case;
- por titular: transação mais antiga em hoje - 90 ou antes, saídas nas doze categorias e um salário em cada mês de calendário do histórico, em todos os dias de 2027 e 2028;
- a regra do `<= -31` para a categoria do envelope;
- a ligação de cada compra com a fatura, a filtragem por escopo, a carga padrão para espaço sem cenário e a sincronização posterior.

### Comandos de verificação e resultado

| Comando | Resultado |
|---|---|
| `npm test -w @norte/fixtures` | Passou: 3 arquivos, 83 testes, cerca de 2,6 s |
| `npm run lint` | Passou, 0 erros e 0 avisos |
| `npm run typecheck` | Passou nos quatro workspaces |
| `npm test` | Passou: domain 264, fixtures 83, api 1 (Jest), web 1 |
| `npm run build` | Passou; `dist` de fixtures traz os quatro JSON e não traz os testes |
| `npx prettier --check .` | Sem diferença |
| `npx tsx prisma/seed.ts` em `apps/api` | Imprime "4 instituições (America/Sao_Paulo)" |

Também conferi que os testes pegam uma carga errada: trocar o `diaDoMesCorrente` 24 da Camila por `diasAPartirDeHoje: -10` faz falhar quatro testes.

### Decisões

**Outros sem regra (ponto em aberto 1).** "Outros" é a única categoria sem regra. A R7 já a define como a categoria de quem não casa com nenhuma regra, e uma regra que levasse a Outros contrariaria a frase "a saída de Outros é uma descrição que não casa com nenhuma regra" ou seria uma regra sem uso. As outras onze têm de três a seis regras.

**Senhas de demonstração.** Uma constante por usuário em `usuarios.ts` (`SENHA_DEMONSTRACAO_CAMILA`, `_RODRIGO`, `_LETICIA`, `_MARCOS` e `_ADMIN`), repetida no campo `senhaDemonstracao` de cada usuário. São texto, só para o modo completo local, com dados fictícios. O seed da etapa 4 grava o hash Argon2id, e o README da etapa 9 publica as credenciais.

**Salário em Transferências.** Nenhuma das doze categorias é de renda. A regra "salário" leva o salário para Transferências, como uma entrada recebida, para que ele não caia em Outros e não baixe a taxa de categorização automática.

**Formato do JSON.** Cada transação tem `data` como `{ "diasAPartirDeHoje": n }` ou `{ "diaDoMesCorrente": n }`, e o mesmo formato vale para o fechamento e o vencimento das faturas, a data das recorrências e o `expiraEm` de cenário. Contas têm uma `chave` local, que transações, faturas e recorrências usam para apontar a conta. Cada transação traz `categoriaEsperada`, que só documenta e testa a carga e não sai na carga resolvida. Cenários apontam espaço e quem consentiu pela chave do usuário (`camila`, `leticia`).

**Datas do histórico.** O salário cai em 0, -28, -56, -84 e -112 dias. Com passo de 28 dias, todo mês de calendário do histórico tem um salário em qualquer dia do ano, inclusive fevereiro. As parcelas anteriores de cada compra ficam a cada 30 dias antes da última (Notebook em -105, -75, -45 e -15), na categoria Compras.

**Transações futuras.** Algumas transações têm `diasAPartirDeHoje` positivo, de 2 a 8, para que a sincronização posterior tenha o que importar. Nenhuma é da categoria de um envelope nem é parcela.

**Carga padrão.** Solário (conta, poupança e cartão com fatura aberta e uma paga), Timbira (conta e cartão com fatura aberta, uma paga e uma compra parcelada), Trocado (carteira) e Cumeeira (carteira de investimento), com histórico de até 84 dias. Ela também deixa Alimentação e Mercado só em -31 ou antes, para que conectar a Carteira Trocado na demonstração da Camila mude saldos e livre para gastar sem mexer no envelope.

**Ligação entre compra e fatura.** A transação da carga pode ter `fatura`, a chave de uma fatura do mesmo cartão. Só liguei compras cuja data cai no ciclo da fatura, depois do fechamento do mês anterior e até o fechamento, em todos os dias de 2027 e 2028; o teste confere isso. Transações com `diaDoMesCorrente` não são ligadas, porque a distância até o fechamento muda com o dia. O Cartão Solário da Camila não tem compra do histórico ligada: o ciclo da fatura aberta começa entre hoje - 3 e hoje. O valor de cada fatura é o da especificação e não é a soma das compras ligadas.

**Fechamento das faturas e dias do cartão.** O fechamento fica 7 dias antes do vencimento. `dia_fechamento` e `dia_vencimento` da conta `CARTAO` são os dias do mês do fechamento e do vencimento da fatura `ABERTA` resolvida.

**Conexões dos cenários.** `consentidoEm` e `ultimaSincEm` são o instante do seed ou do carregamento da demonstração. `expiraEm` é esse instante mais 12 meses, menos a Carteira Trocado de Marcos, que expira nesse instante mais 5 dias.

**Ids.** Instituições, categorias, regras, usuários, espaços, envelopes e compras têm uuid fixo. Conexões, contas, faturas, transações e recorrências recebem id de `gerarId`, passado pelo chamador (`crypto.randomUUID` na API e no MSW). A mesma carga padrão pode ir para vários espaços, então essas linhas não podem ter id fixo.

**Sem regra em fixtures.** A carga resolvida não traz categoria. `montarDadosDaConexao` categoriza com `categorizarDescricao` do domínio e as regras recebidas, para que a API use as regras do banco e o MSW as do estado em memória. As contas do painel nos testes vêm de `calcularResumo`, `calcularComprometido`, `montarEnvelopeResposta` e `calcularAlertas`.

**Arquivos além da estrutura de `standards.md`.** `demonstracao.ts` monta o estado inicial que o seed e o MSW precisam, e `testes/apoio.ts` fica fora do build, como `src/testes` no domínio.

### Para as etapas 4, 5 e 8

- Seed: `montarEstadoDeDemonstracao({ agora, gerarId })` traz todas as linhas no formato das tabelas, em centavos. Falta gravar os hashes das senhas e recalcular os alertas com o service.
- `POST /conexoes`: `obterCargaDaInstituicao({ instituicaoId, espacoId, escopos, referencia: hoje })` e depois `montarDadosDaConexao` com as regras do banco.
- Sincronização: `listarTransacoesParaSincronizar({ ..., referencia, hoje })`, com `referencia` igual ao dia de `consentido_em` em São Paulo. A transação aponta a conta pela chave; a conta gravada é reencontrada pelo apelido dentro da conexão, que o teste garante único por carga, e a fatura pelo par conta e vencimento.
- MSW: `montarEstadoDeDemonstracao` na carga e no "Reiniciar demonstração", e `extrairEstadoFinanceiro(estado, espacoId)` para chamar as funções do domínio.

### Definições que faltaram

Nenhuma trava as próximas etapas. Onde foi preciso escolher, a escolha está nas decisões acima.

1. Regra para "Outros" (ponto em aberto 1 de `business-rules.md`).
2. Ciclo da fatura. Não está dito quais compras pertencem a qual fatura nem se `valor_parcial` deve ser a soma delas.
3. Referência das datas de uma conexão. A especificação manda as sincronizações usarem o dia em que a conexão foi criada, mas não há coluna para esse dia. Proponho derivar do dia de `consentido_em`, que a renovação não altera.
4. `expira_em` da Carteira Trocado de Marcos. Hoje + 5 não é o consentimento mais 3, 6 ou 12 meses. Como a referência das datas é o dia da criação, o consentimento ficou no dia do seed e o `expira_em` vem fixo da carga.
5. Conta de destino na sincronização. Contas e faturas não têm identificador externo, só as transações. A chave proposta é o apelido dentro da conexão.
6. Categoria das entradas. As doze categorias não têm uma de renda; o salário foi para Transferências.
7. `fatura.fechamento`, `conta.dia_fechamento` e `conta.dia_vencimento` são obrigatórios ou existem no modelo, mas a carga da especificação só dá o vencimento.

### Dificuldades

- O TypeScript infere os JSON importados com `string` no lugar dos enums. Cada arquivo é convertido uma vez para `ArquivoInstituicao` em `resolver-datas.ts`, e o teste de formato confere os enums, os campos e as referências em tempo de execução.
- Contei mal as recorrências de cenário na primeira versão do teste (10 em vez de 8). O teste foi corrigido; a carga estava certa.

## Etapa 4: base da API

### O que foi entregue

| Pasta ou arquivo | Conteúdo |
|---|---|
| `prisma/schema.prisma` | As 15 tabelas e os 11 enums do DBML, com os acréscimos de `architecture.md`: `alerta.chave` (única com `espaco_id`), `regra_categorizacao.ordem`, `transacao.compra_id`, `transacao.id_externo` (único com `conta_id`), `registro_auditoria.espaco_id` e `usuario_id` opcionais. Models em PascalCase e campos em camelCase com `@@map` e `@map`, dinheiro em `Decimal @db.Decimal(14, 2)`, `@db.Date` nas colunas `date`, sem `onDelete: Cascade` |
| `prisma/migrations/20261216000000_inicial` | Primeira migração, gerada com `prisma migrate diff --from-empty` |
| `prisma.config.ts` | Schema, pasta de migrações, comando do seed e a URL do banco. Lê o `.env` com `process.loadEnvFile` |
| `prisma/seed.ts` | Monta as classes do seed e chama `CargaInicialService.popular` |
| `src/main.ts` | Lê o ambiente, aplica `configurarAplicacao` e sobe na porta `PORT` |
| `src/comum/` | `ambiente.ts`, `DominioException` e `lancarSeRecusado`, `ExcecaoFilter` (`traduzirExcecao`), `criarValidationPipe`, `JwtGuard`, `PapelGuard`, os decorators `@Publica`, `@RotaFinanceira`, `@RotaAdmin`, `@SoTitular`, `@UsuarioAtual` e `@MembroAtual`, os tipos `UsuarioContexto` e `MembroContexto`, `configurarAplicacao` (prefixo `/api/v1`, CORS, pipe, filtro e Swagger) |
| `src/prisma/` | `PrismaService` com `@prisma/adapter-pg`, `PrismaModule` global e `conversoes.ts` (decimal e centavos, `date` e `AAAA-MM-DD`, `timestamp` e ISO) |
| `src/auth/` | `POST /auth/cadastro`, `POST /auth/login`, `GET /me`, `AuthService`, `SenhaService` (Argon2id), `UsuarioRepository` e os DTOs |
| `src/conexoes/`, `src/contas/`, `src/transacoes/`, `src/comprometido/`, `src/envelopes/` | Repositories de leitura: conexões (listar e buscar por id), contas (listar, buscar por id e entradas do domínio), faturas, transações, recorrências e envelopes no formato das entradas do domínio. `ConexaoService.obter` mostra o 404 de outro espaço. Nenhuma rota da etapa 5 |
| `src/alertas/` | `AlertaService.recalcular` e `AlertaRepository.gravarPorChave` |
| `src/fonte-dados/` | `FonteDadosService.montarEstadoInicial`, o único ponto que importa `@norte/fixtures` |
| `src/carga-inicial/` | `CargaInicialService` e `CargaInicialRepository`, usados só pelo seed |
| `apps/api/.env` | Criado a partir do `.env.example`, com um `JWT_SECRET` aleatório. Fora do git |

Testes Jest (11 arquivos, 64 testes), com os repositories trocados por dublês:

| Arquivo | O que confere |
|---|---|
| `comum/jwt.guard.spec.ts` | Rota pública passa sem token; 401 sem token, com token de outro segredo, com texto que não é JWT, com token vencido, com payload fora do formato, com usuário inexistente, bloqueado ou fora do espaço do token; o papel no espaço vem do banco e não do token; o administrador passa conferindo só o status, com espaço nulo; administrador bloqueado recebe 401 |
| `comum/papel.guard.spec.ts` | Administrador em rota financeira e em rota só do titular recebe 403; usuário comum em `/admin` recebe 403; segundo titular em rota só do titular recebe 403; os casos permitidos passam |
| `comum/excecao.filter.spec.ts` | Por HTTP, com um controller de teste: o status e o corpo de cada um dos sete códigos, `detalhes` vazio fora de `ENTRADA_INVALIDA`, DTO inválido e campo desconhecido com `detalhes`, JSON malformado, rota inexistente com 404, erro inesperado com 500 genérico e sem o texto interno, CORS para a origem do web |
| `comum/validacao.pipe.spec.ts` | Mensagens repetidas de um campo viram um detalhe; campo desconhecido e caminho de campo aninhado |
| `conexoes/conexao.service.spec.ts` | Isolamento R1: conexão de outro espaço e conexão inexistente respondem 404 `NAO_ENCONTRADO` |
| `prisma/isolamento.spec.ts` | Com um Prisma espião: cada método de leitura financeira põe o `espacoId` no `where`, direto ou pela conexão |
| `auth/auth.service.spec.ts` | "Camila Duarte" cria "Espaço de Camila" com e-mail normalizado e token de titular; validade de 8 horas; e-mail duplicado e corrida de cadastro com 409; login com espaço e papel; login do administrador com nulos; bloqueado, senha errada e e-mail desconhecido com 401 e a mesma mensagem |
| `alertas/alerta.service.spec.ts` | Grava as chaves que o domínio calcula; recalcular de novo não duplica, não muda `lido` e não apaga; subir o consumo cria só a faixa nova |
| `alertas/alerta.repository.spec.ts` | O upsert usa `(espaco_id, chave)`, atualiza só `mensagem` e não passa `lido` |
| `prisma/conversoes.spec.ts` | Decimal para centavos e volta, `date` sem deslocar o dia |
| `app.module.spec.ts` | O grafo de dependências da API monta sem abrir conexão com o banco |

### Comandos de verificação e resultado

| Comando | Resultado |
|---|---|
| `npm run lint` | Passou, 0 erros e 0 avisos |
| `npm run typecheck` | Passou nos quatro workspaces |
| `npm test` | Passou: domain 264, fixtures 83, api 64 (Jest), web 1 |
| `npm run build` | Passou |
| `npx prettier --check .` | Sem diferença |
| Cópia limpa (sem `node_modules`, `dist`, client gerado e `.env`) com `npm ci`, `typecheck`, `test` e `build` | `npm ci` gerou o client pelo `postinstall`; os três comandos passaram |
| `npm run db:up` | Passou. Contêiner `norte-mvp-db-1` com a 5433 do host ligada à 5432 do contêiner |
| `npm run db:migrate` | Passou. Aplicou `20261216000000_inicial` em `localhost:5433`, sem pergunta |
| `npm run db:seed` | Passou. Camila: 3 conexões, 6 contas, 2 faturas, 71 transações, 4 recorrências, 1 envelope, 3 alertas. Rodrigo e Letícia: 3, 5, 2, 64, 2, 1, 4. Marcos: 2, 3, 1, 35, 2, 0, 1. No total, 5 usuários (hash `$argon2id$`), 4 vínculos de membro, 4 instituições, 12 categorias e 41 regras |
| Alertas no banco depois do seed | Camila: `ENVELOPE` 70, `ENVELOPE` 90 e `FATURA` do Cartão Solário (R$ 1.840,00). Rodrigo e Letícia: `ENVELOPE` 70, 90 e 100 de Mercado e `VENCIMENTO` do Cartão Timbira ("vence em 2 dias"). Marcos: `FATURA` do Cartão Solário (R$ 1.489,90). Todos não lidos |
| API na porta 3100 (`npm run build` e `node --env-file-if-exists=.env dist/main.js`) | Login dos cinco usuários: 200 com token. `GET /me` com cada token: 200; Camila, Rodrigo e Marcos como `TITULAR`, Letícia como `SEGUNDO_TITULAR` no Espaço de Rodrigo, admin com `espaco` nulo. Sem token: 401 `NAO_AUTENTICADO` com o corpo padrão. Login com e-mail inválido e senha vazia: 400 `ENTRADA_INVALIDA` com `detalhes` de `email` e `senha`. Senha errada: 401. Cadastro: 201, com espaço Free "Espaço de Beatriz" e o e-mail gravado em minúsculas; o mesmo e-mail de novo: 409 `CONFLITO`. `/api/docs`: 200 |
| `AlertaService.recalcular` duas vezes em cada espaço, no banco, depois de marcar como lido o alerta `FATURA` da Camila | Continuaram 3, 4 e 1 alertas, e o alerta lido continuou lido. O script temporário não ficou no repositório |
| `npm run db:seed` de novo | Passou, com as mesmas contagens por espaço: 5 usuários, 3 espaços, 8 conexões, 14 contas, 5 faturas, 170 transações, 8 recorrências, 2 envelopes, 8 alertas. O usuário do teste de cadastro saiu. O login da Camila continuou respondendo 200 |
| `npm run db:reset` | Não rodado. O Prisma recusa `migrate reset` quando detecta um agente de IA sem o consentimento explícito do usuário, e esse consentimento não foi contornado. O comando fica para o usuário rodar no terminal. O script foi conferido: na raiz, `build:packages` e depois `db:reset` da API, que roda `prisma migrate reset --force && prisma db seed` |
| Antes da mudança de portas: API na 3100 sem banco | Login válido sem banco respondeu 500 `ERRO_INTERNO` genérico, sem detalhe interno |

### Decisões

**Client do Prisma em clone limpo.** O generator `prisma-client` grava o client em `apps/api/src/generated/prisma`, que está no `.gitignore` e fora do lint. O `postinstall` do workspace da API roda `prisma generate`, e o `npm ci` da raiz executa esse script. O `generate` não precisa de banco: o `prisma.config.ts` usa `process.env.DATABASE_URL ?? ''` em vez do `env()` do Prisma, que falharia sem a variável no CI. Opções do generator: `moduleFormat = "esm"` e `importFileExtension = "js"`, para o client compilar com `nodenext`.

**`.env` sem `dotenv`.** O Prisma 7 não lê o `.env`. O `prisma.config.ts` e o seed usam `process.loadEnvFile('.env')` quando o arquivo existe, e os scripts `start` e `dev` usam `node --env-file-if-exists=.env`. Nenhum pacote foi instalado nesta etapa.

**Scripts.** `db:migrate` roda `prisma migrate deploy`, que aplica as migrações sem pergunta. Criar uma migração nova continua sendo `npx prisma migrate dev --name <nome>` dentro de `apps/api`. `db:seed` roda `prisma db seed`, que executa o comando do `prisma.config.ts` (`tsx prisma/seed.ts`). `db:reset` roda `prisma migrate reset --force` e depois `prisma db seed`, porque o Prisma 7 não roda o seed no reset e não tem mais `--skip-seed`. Na raiz, `db:seed` e `db:reset` rodam `build:packages` antes, porque o seed importa o `dist` de `@norte/domain` e `@norte/fixtures`.

**Estratégia do seed.** Limpar e recriar. `CargaInicialRepository.substituirTudo` apaga todas as tabelas, das dependentes para as principais, e grava a carga de `montarEstadoDeDemonstracao` numa única transação. Conexões, contas, faturas, transações e recorrências recebem ids novos a cada execução, então upsert não serviria. Rodar `db:seed` duas vezes deixa as mesmas contagens. Isso também apaga usuários criados pelo cadastro, o que combina com o `db:reset` antes de cada demonstração. Depois da gravação, o seed chama `AlertaService.recalcular` para cada espaço, com o dia do seed como hoje.

**Seed sem injeção do Nest.** O `tsx` usa o esbuild, que não emite os metadados de decorators que a injeção do Nest lê. O `seed.ts` instancia as mesmas classes da API à mão (`PrismaService`, repositories, `AlertaService`, `SenhaService`, `FonteDadosService`, `CargaInicialService`). Assim o seed chama os mesmos services, sem compilar antes.

**Dia de referência da conexão.** Não há coluna. O dia de `consentido_em` em São Paulo é a referência, como proposto na etapa 3. O seed grava `consentido_em` com o instante do seed, então a referência é o dia do seed. O schema documenta isso no campo.

**Relações opcionais com `Restrict`.** O Prisma usa `SET NULL` por padrão em relação opcional. `transacao.categoria_id`, `transacao.fatura_id`, `registro_auditoria.usuario_id` e `registro_auditoria.espaco_id` ficaram com `onDelete: Restrict`, para que o banco não anule nada sozinho e a regra fique no service (ADR-13), como na R15. As chaves estrangeiras mantêm o `ON UPDATE CASCADE` padrão do Prisma, que não apaga nada e não se aplica, porque os ids não mudam.

**Valores padrão.** `id` usa `@default(uuid())`, gerado pelo Prisma, e `criado_em` usa `@default(now())`. Não são colunas novas.

**Guard e papéis.** O `JwtGuard` é global (`APP_GUARD` no `AuthModule`). Ele lê o `Bearer`, verifica a assinatura e o formato do payload, busca no banco o status, o papel de sistema e o vínculo do usuário, chama `avaliarSessao` com o papel de sistema do banco e grava `requisicao.usuario` com o papel no espaço lido do banco. Os decorators de acesso gravam o metadado e aplicam o `PapelGuard`, que roda depois do guard global e usa `avaliarAcessoFinanceiro` e `avaliarAcessoAdmin` do domínio. `@SoTitular()` no método prevalece sobre `@RotaFinanceira()` na classe.

**Erros.** O filtro traduz `DominioException` pelo código. Exceções do Nest e do Express viram o código do status (400, 401, 403, 404 e 409), com a mensagem padrão do domínio, sem o texto original. Outro status 4xx vira `ENTRADA_INVALIDA`. 5xx e erros desconhecidos viram `ERRO_INTERNO`, e o erro original só vai para o log. JSON malformado responde 400 `ENTRADA_INVALIDA`.

**Validação.** As mensagens dos DTOs são em português, escritas em cada decorator. Campo desconhecido vira "Campo não permitido.". Mensagens iguais do mesmo campo viram um detalhe só.

**Cadastro e login.** O e-mail é gravado e buscado com `normalizarEmail`. Login de usuário bloqueado só é recusado depois de conferir a senha, com a mesma mensagem da credencial errada, para não revelar o status. Uma corrida entre dois cadastros com o mesmo e-mail cai no índice único, e o repository a devolve como 409.

**Pastas além de `standards.md`.** `src/carga-inicial/`, só para o seed. `FaturaRepository` ficou em `contas/` e `RecorrenciaRepository` em `comprometido/`, que são os módulos que as usarão na etapa 5.

### Para a etapa 5

- Controller financeiro: `@RotaFinanceira()` na classe e `@MembroAtual() membro: MembroContexto` no método; o service recebe `membro.espacoId` como primeiro argumento.
- Service: `lancarSeRecusado(avaliarX(...))` para as decisões do domínio e `throw new DominioException('NAO_ENCONTRADO')` quando o repository devolve nulo.
- Repository: `espacoId` primeiro, no `where`; conta, transação e fatura filtradas por `conexao: { espacoId }`; dinheiro só com `lerCentavos` e `gravarCentavos`.
- Depois de cada escrita que muda dado financeiro: `await alertaService.recalcular(espacoId)`.
- Remoção de fatura ou envelope: apagar os alertas pela chave na mesma transação (ADR-11).

### Dificuldades com as versões

- **Prisma 7.** Não lê o `.env`, e o `env()` do config falha sem a variável, o que quebraria o `postinstall` no CI. `prisma migrate reset` não tem mais `--skip-seed` e não roda o seed. O generator novo (`prisma-client`) precisa de `output`, e sem `importFileExtension = "js"` os imports do client não compilam com `nodenext`. A CLI avisa que existe a 8.0.0-rc; o projeto fica na 7.10.1.
- **Nest 12.** O guia de migração não trouxe mudança que afetasse guards, filtros ou o `ValidationPipe` (`exceptionFactory` continua igual). O Express é o 5.
- **Jest em ESM.** Sem `jest` global em ESM, os dublês são objetos e classes escritos à mão, sem `jest.fn`. O aviso do Node sobre `--experimental-vm-modules` continua.
- **`tsx` e decorators.** Sem metadados de decorators no esbuild, o seed monta as dependências à mão.

### Conflito de portas

Na primeira tentativa, `npm run db:up` falhou com "Bind for 127.0.0.1:5432 failed: port is already allocated". A 5432 e a 3000 do host estão ocupadas por contêineres de outro projeto (`financas-app-db-1` e `financas-app-web-1`, de `C:\Repos\financas-app`). Esses contêineres não foram parados nem alterados. A decisão, registrada em `.ai/tech-stack.md` e `.ai/architecture.md`, foi mudar o Norte para a API na 3100 e o banco na 5433 do host, com o web na 5173. Mudaram `docker-compose.yml` (`'5433:5432'`), `apps/api/.env.example` e o `.env` local (`DATABASE_URL` na 5433 e `PORT=3100`), `apps/web/.env.example` (`VITE_API_URL` na 3100), o padrão de `PORT` em `src/comum/ambiente.ts` e o README, que ganhou a tabela de portas. O contêiner parado `financas-dev-db` também declara a 5433, mas não está rodando; se ele subir, as duas portas entram em conflito de novo.

### Definições que faltaram

1. Mensagens de validação. `standards.md` define o formato de `detalhes`, mas não os textos. Escrevi mensagens curtas em português em cada DTO.
2. Status HTTP fora da tabela de erros (por exemplo 405 e 413). Viram `ENTRADA_INVALIDA` com 400.
3. Usuários criados pelo cadastro somem no `db:seed` e no `db:reset`. A especificação não diz se o seed preserva dados do usuário; como `db:reset` recria tudo, o seed faz o mesmo.

## Etapa 5, primeira metade

Entregue no commit `2d6add8` por uma sessão anterior, que foi interrompida duas vezes antes do aceite por HTTP e deste registro. Esta seção foi escrita a partir do código e da auditoria feita na sessão seguinte.

### O que foi entregue

| Rota | Módulo | Status de sucesso |
|---|---|---|
| `GET /instituicoes`, `GET /categorias` | `catalogo` | 200 |
| `GET /conexoes`, `POST /conexoes` | `conexoes` | 200 e 201 |
| `POST /conexoes/{id}/sincronizar`, `POST /conexoes/{id}/renovar` | `conexoes` | 200 |
| `DELETE /conexoes/{id}` | `conexoes` | 204, sem corpo |
| `GET /contas` | `contas` | 200 |
| `GET /resumo` | `resumo` | 200 |
| `GET /comprometido?dias=` | `comprometido` | 200 |
| `GET /alertas`, `PATCH /alertas/{id}` | `alertas` | 200 |
| `GET /transacoes`, `PATCH /transacoes/{id}` | `transacoes` | 200 |
| `GET /envelopes`, `POST /envelopes`, `PATCH /envelopes/{id}`, `DELETE /envelopes/{id}` | `envelopes` | 200, 201, 200 e 204 |

- Todos os controllers financeiros usam `@RotaFinanceira()` na classe e `@MembroAtual()`; o `espacoId` vem sempre do token.
- DTOs com `class-validator`: `CriarConexaoDto`, `RenovarConexaoDto`, `ConsultaComprometidoDto`, `MarcarAlertaDto`, `ConsultaTransacoesDto`, `ReclassificarTransacaoDto`, `CriarEnvelopeDto`, `AlterarEnvelopeDto`, `ConsultaEnvelopesDto`, mais os comuns `IdParamDto` (uuid) e `ConsultaPaginadaDto`.
- `ConexaoService` concentra conectar, sincronizar (manual com auditoria e do agendador sem), renovar, revogar (R5 em `revogarNaTransacao`, reaproveitada pela remoção de membro) e a exclusão por inteiro da R15 (`excluirPorInteiroNaTransacao`). `marcarVencidas` é o único caminho para `EXPIRADA`.
- `TransacaoBanco` (`src/prisma/transacao-banco.ts`) abre a transação do Prisma e entrega o cliente aos repositories, que o recebem como último parâmetro.
- No domínio entraram `listarChavesAlertaDasFaturas` e `montarPrefixoChaveAlertaEnvelope`, e na carga `montarTransacoesDaSincronizacao`, que com `montarDadosDaConexao` serve ao `POST /conexoes` e à sincronização pela `FonteDadosService`.

### Auditoria desta sessão

Comparei cada rota com `business-rules.md`, `standards.md` e a tabela de rotas. Todas estão registradas no `AppModule`, têm DTO onde recebem corpo ou consulta, e devolvem os status da tabela de `standards.md`. Os testes exigidos já existiam:

| Exigência | Onde |
|---|---|
| R2, inclusive o exemplo do Marcos com uma `EXPIRADA`, e `REVOGADA` fora da conta | `conexao.service.spec.ts`, bloco "R2: limite do plano Free" |
| R4: revogar e renovar por quem não consentiu respondem 403 | `conexao.service.spec.ts` |
| R5: os quatro passos na ordem, numa transação, conexão `REVOGADA`, alertas de fatura apagados pela chave, auditoria e recálculo depois | `conexao.service.spec.ts`, bloco "DELETE /conexoes/{id}" |
| Sincronização idempotente e `categoria_manual` preservada | `conexao.service.spec.ts` |
| Passagem para `EXPIRADA` na listagem e na sincronização | `conexao.service.spec.ts` |
| 409 de sincronizar (`EXPIRADA` e `REVOGADA`) e de renovar (`REVOGADA`, outra `ATIVA` da mesma instituição), 403 `LIMITE_PLANO` de renovar | `conexao.service.spec.ts` |
| R1 (404) para conexão, transação, envelope e alerta | specs de cada service |
| R1 para conta | Não há rota de conta por id. A listagem de `GET /contas` e o filtro de cada método do repository estão cobertos em `conta.service.spec.ts` e `prisma/isolamento.spec.ts` |

Não encontrei falta que pedisse código novo nesta parte.

### Comandos de verificação e resultado

| Comando | Resultado |
|---|---|
| `npm run lint` | Passou, 0 erros e 0 avisos |
| `npm run typecheck` | Passou nos quatro workspaces |
| `npm test` | Passou: domain 268, fixtures 87, api 129 (15 suítes Jest), web 1 |

### Decisões

- `GET /alertas` lê os alertas do espaço e pagina em memória com `paginar` e `ordenarPorCriadoEmDesc` do domínio, a mesma ordem do modo demonstração. `GET /transacoes` faz o mesmo com `filtrarTransacoes` e `ordenarTransacoes`.
- `DELETE /envelopes/{id}` apaga os alertas `ENVELOPE` pelo prefixo `ENVELOPE:<envelopeId>:` e o envelope na mesma transação.
- O cálculo do resumo, do comprometido e do envelope chama `calcularResumo`, `calcularComprometido` e `montarEnvelopeResposta` do domínio. Nada é recalculado na API.

### Dificuldades

A sessão que escreveu esta metade foi interrompida duas vezes: o código ficou commitado, mas o aceite por HTTP e este registro ficaram para a sessão seguinte.

## Etapa 5, segunda metade

### O que foi entregue

| Rota | Módulo | Acesso | Status de sucesso |
|---|---|---|---|
| `GET /espaco` | `espaco` | Membros | 200 |
| `POST /espaco/convites` | `espaco` | Titular (recusa pelo domínio) | 201, com o convite e o token |
| `POST /convites/{token}/aceitar` | `espaco` | Pública, com token de acesso opcional | 200, com token de acesso novo |
| `DELETE /espaco/membros/{usuarioId}` | `espaco` | Titular (recusa pelo domínio) | 204 |
| `DELETE /me` | `espaco` | Membros; administrador recebe 403 | 204 |
| `GET /privacidade/auditoria` | `privacidade` | Membros | 200, paginado |
| `GET /privacidade/exportacao?formato=json\|csv` | `privacidade` | Membros | 200, JSON ou `text/csv` |
| `GET`, `POST`, `PATCH /admin/instituicoes` | `admin` | Administrador | 200, 201 e 200 |
| `GET`, `POST`, `PATCH /admin/categorias` | `admin` | Administrador | 200, 201 e 200 |
| `GET`, `POST`, `DELETE /admin/regras-categorizacao` | `admin` | Administrador | 200, 201 e 204 |
| `GET /admin/usuarios`, `PATCH /admin/usuarios/{id}` | `admin` | Administrador | 200 |
| `GET /admin/metricas` | `admin` | Administrador | 200 |

Arquivos por módulo:

- `src/espaco/`: `EspacoController`, `ConviteController`, `ExclusaoContaController`; `EspacoService` (leitura do espaço, remoção do segundo titular, `apagarEspacoNaTransacao` e a lista de espaços do agendador), `ConviteService` (criar e aceitar), `ExclusaoContaService` (R15); `EspacoRepository` e `ConviteRepository`; DTOs `CriarConviteDto`, `AceitarConviteDto`, `TokenConviteParamDto`, `UsuarioIdParamDto`; o banco em memória dos testes em `testes/banco-espaco.ts`, fora do build.
- `src/privacidade/`: `PrivacidadeController`, `PrivacidadeService`, `AuditoriaRepository` (listar, apagar do espaço, anonimizar), `ConsultaExportacaoDto`.
- `src/admin/`: `AdminController`, `AdminService`, `AdminRepository` e os DTOs de instituição, categoria, regra e usuário.
- `src/agendador/`: `AgendadorModule` com `ScheduleModule.forRoot()` e `AgendadorService`.
- `src/comum/`: `@PublicaComTokenOpcional()` e `@UsuarioOpcional()`; o `JwtGuard` deixa passar sem token só essa rota e, com token, confere como em qualquer rota.
- Repositories que ganharam métodos: `AlertaRepository.apagarDoEspaco`, `EnvelopeRepository.apagarDoEspaco`, `ConexaoRepository.listarConsentidasPorUsuario` e `listar` com cliente de transação opcional, `UsuarioRepository.buscarIdentidade`, `criar` e `apagar`.
- Domínio: `avaliarAceiteConvite` recebe `membroDoEspacoDoConvite` e responde 409 quando quem aceita já é membro do espaço do convite, com teste novo em `espaco.test.ts`.

Comportamento:

- Convite: `PENDENTE` vencido é gravado como `EXPIRADO` em `GET /espaco`, na criação de convite e na tentativa de aceite. O token do convite tem 32 bytes aleatórios em base64url. Criação e auditoria `CONVITE_CRIADO` na mesma transação.
- Aceite: toda a tabela da R3. Quem muda de espaço tem o espaço antigo apagado na mesma transação em que entra no novo, nesta ordem: conexões com os dados delas (`excluirPorInteiroNaTransacao`), alertas, envelopes, convites, auditoria, vínculos e o espaço. Depois o convite fica `ACEITO`, grava-se `CONVITE_ACEITO` e sai um token novo com o espaço do convite e o papel `SEGUNDO_TITULAR`.
- Remoção do segundo titular: numa transação, revoga pela R5 (`revogarNaTransacao`, com `CONEXAO_REVOGADA` e o titular como autor) as conexões não revogadas que o membro consentiu, tira o membro, cria "Espaço de <primeiro nome>" Free com ele como titular e grava `MEMBRO_REMOVIDO`. Depois recalcula os alertas. O token antigo dele passa a responder 401 no `JwtGuard`, porque ele já não é membro do espaço do token.
- R15: único membro apaga o espaço inteiro e o usuário, sem `CONTA_EXCLUIDA`. Com outro membro, as conexões de quem sai são apagadas por inteiro, sem `REVOGADA` e sem `CONEXAO_REVOGADA`; o segundo titular vira titular se quem saiu era o titular; os registros de auditoria de quem saiu ficam com `usuario_id` nulo; grava-se `CONTA_EXCLUIDA` com `usuario_id` nulo; depois os alertas são recalculados.
- Exportação: JSON com contas, transações, envelopes de todos os meses e consentimentos; CSV com `gerarCsvTransacoes`. As duas gravam `DADOS_EXPORTADOS` com o formato no detalhe. `formato` fora de `json` e `csv`, ou ausente, responde 400.
- Admin: criar, alterar ou apagar regra só grava a regra, sem recategorizar. `PATCH /admin/usuarios/{id}` sem campo responde 400 com `detalhes`, com `plano` para administrador responde 409, e o plano vale para o espaço do usuário. Rebaixar para Free só muda a coluna `plano`.
- Agendador: `@Cron('0 0 0,6,12,18 * * *', { timeZone: 'America/Sao_Paulo', waitForCompletion: true, unrefTimeout: true })`. Para cada espaço: `ConexaoService.marcarVencidas`, `ConexaoService.sincronizarSemAuditoria` em cada `ATIVA` e `AlertaService.recalcular`. A falha de um espaço vai para o log e não para os outros. O job só sobe no bootstrap da aplicação, que os testes não fazem, e `unrefTimeout` não segura o processo.

### Testes Jest novos

| Arquivo | O que confere |
|---|---|
| `espaco/convite.service.spec.ts` | Cada linha das duas tabelas da R3: segundo titular 403, Free 403 `LIMITE_PLANO`, dois membros 409, `PENDENTE` 409, vencido gravado como `EXPIRADO` sem bloquear, caso válido com 7 dias e `CONVITE_CRIADO` na transação; token inexistente 404, `EXPIRADO` e `ACEITO` 409, vencido gravado na tentativa, usuário novo como `SEGUNDO_TITULAR`, sem nome e senha 400, e-mail já cadastrado sem token 409, mudança de espaço com a ordem das remoções, não único membro 409, conexão `ATIVA` 409, e-mail diferente 403, já membro do espaço 409, administrador 403 |
| `espaco/espaco.service.spec.ts` | `GET /espaco` com membros, convites e `EXPIRADO` na leitura; remoção: 403, 404, 409 para o próprio titular, ordem dos passos, conexões `REVOGADA`, espaço Free novo, `MEMBRO_REMOVIDO` e o 401 do token antigo pela função do guard |
| `espaco/exclusao-conta.service.spec.ts` | R15: administrador 403; único membro com a ordem e sem `CONTA_EXCLUIDA`; outro membro com conexões apagadas por inteiro, `usuario_id` nulo, `CONTA_EXCLUIDA`, sem promoção; titular que sai promove o segundo titular; conexão `REVOGADA` de um espaço antigo também sai |
| `privacidade/privacidade.service.spec.ts` | Auditoria só do espaço, mais recente primeiro, paginada e com 400; exportação JSON e CSV; `DADOS_EXPORTADOS` nas duas; `formato` inválido ou ausente com 400 pelo `ValidationPipe` |
| `admin/admin.service.spec.ts` | Usuário comum 403 e administrador passa no `AdminController`; plano, bloqueio, 409 de plano em administrador, 400 sem campo, 404; lista de usuários por nome, paginada e sem campo `Centavos`; regras pela ordem e sem recategorizar; métricas com a taxa de 75% do exemplo da R13 |
| `agendador/agendador.service.spec.ts` | Marca vencidas, sincroniza só as `ATIVA` sem auditoria, recalcula com hoje em São Paulo, isola falhas e registra o cron com o horário e o fuso |
| `comum/jwt.guard.spec.ts` | Três casos da rota com token opcional e o 401 do token antigo do segundo titular removido |

### Comandos de verificação e resultado

| Comando | Resultado |
|---|---|
| `npm run lint` | Passou, 0 erros e 0 avisos |
| `npm run typecheck` | Passou nos quatro workspaces |
| `npm test` | Passou: domain 269, fixtures 87, api 197 (21 suítes Jest), web 1 |
| `npm run build` | Passou; `dist` da API não traz `espaco/testes` |
| `npx prettier --check .` | Sem diferença |
| `docker info` (duas vezes, com 20 s de limite) | Sem resposta do daemon |
| API compilada na porta 3100, sem banco | Subiu com o agendador registrado e 40 rotas mapeadas. Sem token, as 18 rotas novas responderam 401 e uma rota inexistente 404. `POST /convites/abc/aceitar` sem token e com corpo inválido respondeu 400 com `detalhes` de `nome` e `senha`; com token inválido, 401. O processo foi encerrado |

### Aceites com banco pendentes

O Docker Desktop não respondeu durante a sessão e, por instrução, não foi iniciado pelo agente. Ficou sem conferir:

1. `npm run db:up`, `npm run db:migrate` e `npm run db:seed` depois das mudanças desta etapa (não houve mudança de schema nem de migração).
2. `GET /resumo` e `GET /comprometido` por persona, com os valores esperados em centavos: Camila consolidado 3625000, por instituição Solário 1030000, Timbira 65000, Cumeeira 2530000, por tipo corrente 295000, poupança 800000, investimento 2530000, comprometido 170150 (fatura 96000; parcelas 35000 e 18990; recorrências 3990, 2190, 12990 e 990), livre 124850; Rodrigo e Letícia consolidado 1087000, comprometido 163520, livre 423480; Marcos consolidado 143030, comprometido 200010, livre -56980.
3. `GET /envelopes` (Camila 73600 e 92; Rodrigo 131460 e 109) e `GET /alertas` (3, 4 e 1).
4. O exercício por HTTP de todas as rotas da etapa 5: conexão da Carteira Trocado pela Camila (201 e resumo diferente), duas sincronizações sem duplicar, renovação, revogação (contas somem, conexão `REVOGADA`, resumo volta), terceira conexão do Marcos (403 `LIMITE_PLANO`), Rodrigo revogando conexão da Letícia (403), recurso de outro espaço (404), administrador em rota financeira e usuário comum em `/admin` (403), convite da Camila aceito por um e-mail novo, remoção do segundo titular, exportação JSON e CSV, auditoria, rotas de admin e `DELETE /me`.
5. `npm run db:seed` no fim, para devolver o banco ao estado inicial.

Os números dos itens 2 e 3 já são conferidos pelos testes de `packages/fixtures` com as funções do domínio, que a API chama sem refazer a conta. O que falta é a prova pelo banco e por HTTP.

### Decisões

- `DELETE /me` ficou no módulo `espaco`, junto do aceite e da remoção de membro, porque os três mexem no espaço e nos vínculos e reusam `apagarEspacoNaTransacao`. Pôr a rota em `privacidade` criaria ciclo entre módulos. `GET /me` continua em `auth`.
- Para evitar ciclos de módulos, `ConexoesModule` declara `EspacoRepository` e `PrivacidadeModule` declara `ConexaoRepository` direto, como o `AlertasModule` já fazia. São classes sem estado.
- `POST /espaco/convites` e `DELETE /espaco/membros/{usuarioId}` usam `@RotaFinanceira()` e deixam a recusa de quem não é titular para `avaliarCriacaoConvite` e `avaliarRemocaoMembro`, com as mensagens do domínio.
- Aceite sem token e sem `{ nome, senha }` responde 400 com `detalhes`. Com token, o corpo é ignorado. Token de acesso inválido na rota de aceite responde 401, mesmo sendo uma rota pública.
- Aceite pelo administrador responde 403 `SEM_PERMISSAO`, por `avaliarAcessoFinanceiro`.
- Auditoria sem valor financeiro: `CONVITE_CRIADO` e `CONVITE_ACEITO` levam o e-mail convidado, `MEMBRO_REMOVIDO` e `CONTA_EXCLUIDA` o nome de quem saiu, `DADOS_EXPORTADOS` o formato (`JSON` ou `CSV`).
- Ordem de `GET /espaco`: membros com o titular primeiro e depois por nome; convites do mais recente para o mais antigo, por `expira_em`, já que todos valem 7 dias.
- Métricas, nos pontos indefinidos da etapa 2, pela leitura mais simples: `usuarios` conta todas as linhas de `usuario`, inclusive o administrador; `conexoesPorInstituicao` conta todas as conexões, de qualquer status, e lista todas as instituições do catálogo, com zero quando não há conexão; a taxa usa todas as transações de todos os espaços.
- `PATCH /admin/instituicoes/{id}` com corpo vazio não muda nada e devolve a instituição. Categoria com nome repetido responde 409.
- Agendador: a falha de um espaço é registrada no log e não interrompe os outros.

### Dificuldades

- A sessão anterior foi interrompida duas vezes antes do aceite e do registro; esta sessão auditou a primeira metade, commitou em fatias e manteve este arquivo atualizado a cada commit.
- O Docker Desktop não respondeu: `docker ps` ficou parado sem saída e `docker info` não respondeu em 20 s, duas vezes. Por instrução, o agente não iniciou o Docker e seguiu sem banco.
- Os registros de auditoria gravados na mesma transação têm o mesmo `criado_em`, porque o PostgreSQL usa o instante do início da transação. A ordem entre eles fica estável pela leitura, mas não diz qual veio primeiro.

### Definições que faltaram

1. Conexões `REVOGADA` de quem foi removido de um espaço continuam apontando para ele, e `conexao.usuario_id` é obrigatório. Na exclusão de conta essas conexões também são apagadas por inteiro, senão a chave estrangeira impediria apagar o usuário. O histórico de consentimento do espaço antigo perde esses registros.
2. Aceite de convite por quem já é membro do espaço do convite (por exemplo, o titular convidando o próprio e-mail). A tabela da R3 levaria a apagar o próprio espaço; a API responde 409. A criação do convite não recusa o e-mail de um membro, porque a tabela da R3 não tem essa linha.
3. Corrida no aceite de usuário novo: dois aceites simultâneos com o mesmo e-mail caem no índice único e o segundo responde 500. Não há regra; a checagem de e-mail cadastrado antes da transação cobre o caso normal.
4. Pontos das métricas do administrador, resolvidos como descrito nas decisões.
5. Bloquear o próprio administrador não tem regra e é permitido.

## Etapa 6: base do frontend

### O que foi entregue

| Pasta ou arquivo | Conteúdo |
|---|---|
| `src/estilos/index.css` | Tailwind 4 com os tokens de `standards.md` declarados uma vez no `@theme`: `marca`, `entrada`, `entrada-texto`, `atencao`, `saida`, `saida-texto`, `investimento`, `fundo`, `cartao` e o raio `rounded-cartao` de 12 px. Fonte `Inter Variable` do `@fontsource-variable/inter` como `font-sans`. Na camada `base`, o fundo da página e o foco visível em todo elemento (`:focus-visible` com contorno na cor de marca) |
| `src/api/cliente.ts` | `requisitar` sobre `fetch`, com base em `VITE_API_URL` (padrão `/api/v1`), `Authorization: Bearer`, 204 como `undefined`, `ErroApi` com `status`, `codigo`, `mensagem` e `detalhes`, 401 que apaga o token, falha de rede como `ErroApi` de status 0. `baixarArquivo` para a exportação. `obterMensagemDeErro` e `obterErrosDeCampo` para as telas |
| `src/api/sessao.ts` | Token em `sessionStorage` (`norte.token`), com aviso aos assinantes e o hook `useToken` (`useSyncExternalStore`) |
| `src/api/consultas.ts` | `criarQueryClient`, as chaves das consultas e `invalidarDadosFinanceiros` |
| `src/api/use*.ts` | Um arquivo de hooks por recurso, para todas as rotas que a etapa 7 usa (lista abaixo) |
| `src/rotas.tsx` | Rotas públicas (`/login`, `/cadastro`), aceite por link (`/convite/:token`, aberta com ou sem sessão), rotas autenticadas e `criarRoteador` |
| `src/componentes/` | Guardas (`RotaPublica`, `RotaAutenticada`, `RotaFinanceira`, `RotaAdmin`), `Layout`, `Navegacao`, `PerfilSessao`, `LayoutPublico`, `ErroDeRota`, os três estados e os blocos básicos (lista abaixo) |
| `src/paginas/` | Uma pasta por tela: `login` (com `EntrarComo`), `cadastro`, `convite`, `painel`, `conexoes`, `comprometido`, `alertas`, `extrato`, `envelopes`, `espaco`, `privacidade`, `admin` |
| `src/mocks/iniciar.ts` | `iniciarModoDemonstracao`, hoje vazia, onde a etapa 8 liga o MSW |
| `src/main.tsx` | Chama `iniciarModoDemonstracao` por import dinâmico só quando `VITE_MODO` é `demo`, e depois monta a aplicação |
| `vite.config.ts` | `base` relativo no modo `demo` (já vinha da etapa 1), porta 5173 fixa e o arquivo de preparo dos testes |
| `src/testes/` | Preparo do Vitest (limpeza do DOM, da sessão e dos dublês) e apoio: `simularApi`, que troca o `fetch` por respostas fixas, e `renderizarRotas`, que monta as rotas reais num roteador em memória |

Telas:

- Login: e-mail e senha com `label`, validação antes de enviar, estado de envio no botão, erro da API em um aviso com a `mensagem` e, quando a API manda `detalhes`, a mensagem de cada campo junto dele. No modo demonstração aparecem antes do formulário os botões "Entrar como", um por usuário de `USUARIOS` da carga.
- Cadastro: nome, e-mail e senha com o mínimo de `TAMANHO_MINIMO_SENHA` e `validarSenha` do domínio, com os mesmos estados.
- Painel: esqueleto que busca `GET /me` e `GET /resumo`, com carregando, erro com "Tentar de novo", vazio sem instituição conectada, aviso de dados desatualizados quando `conexoesDesatualizadas` passa de zero, e os cartões de saldo consolidado, comprometido em 30 dias e livre para gastar.
- As demais rotas autenticadas e o aceite de convite mostram o título e um estado vazio "em construção".

Layout: barra lateral fixa a partir de 1024 px, com a marca, a navegação, o nome do usuário, o espaço, o selo do plano e o botão "Sair". Abaixo disso, uma barra no topo com a marca, o sino de alertas com a contagem e o botão de menu (`aria-label`, `aria-expanded`, `aria-controls`), que abre a mesma navegação e o perfil. A navegação dos alertas mostra a quantidade de não lidos, com o texto "não lidos" para leitor de tela. O administrador vê só "Administração".

### Hooks de `src/api` para a etapa 7

| Arquivo | Hook | Rota |
|---|---|---|
| `useAutenticacao.ts` | `useLogin`, `useCadastro` | `POST /auth/login`, `POST /auth/cadastro`. Guardam o token e limpam o cache |
| | `useMe` | `GET /me`, só com token |
| | `useSair` | Apaga o token e o cache |
| `useInstituicoes.ts` | `useInstituicoes` | `GET /instituicoes` |
| `useCategorias.ts` | `useCategorias` | `GET /categorias` |
| `useConexoes.ts` | `useConexoes`, `useConectar`, `useSincronizar`, `useRenovar`, `useRevogar` | `GET` e `POST /conexoes`, `POST /conexoes/{id}/sincronizar`, `POST /conexoes/{id}/renovar`, `DELETE /conexoes/{id}` |
| `useContas.ts` | `useContas` | `GET /contas` |
| `useResumo.ts` | `useResumo` | `GET /resumo` |
| `useComprometido.ts` | `useComprometido(dias?)` | `GET /comprometido?dias=` |
| `useAlertas.ts` | `useAlertas(consulta)`, `useAlertasNaoLidos(ativo)`, `useMarcarAlerta` | `GET /alertas`, `PATCH /alertas/{id}` |
| `useTransacoes.ts` | `useTransacoes(consulta)`, `useReclassificar` | `GET /transacoes` com `conta`, `categoria`, `de`, `ate`, `q`, `pagina`, `tamanho`; `PATCH /transacoes/{id}` |
| `useEnvelopes.ts` | `useEnvelopes(mes?)`, `useCriarEnvelope`, `useAlterarEnvelope`, `useExcluirEnvelope` | `GET`, `POST`, `PATCH` e `DELETE /envelopes` |
| `useEspaco.ts` | `useEspaco`, `useConvidar`, `useRemoverMembro`, `useAceitarConvite` | `GET /espaco`, `POST /espaco/convites`, `DELETE /espaco/membros/{usuarioId}`, `POST /convites/{token}/aceitar` |
| `usePrivacidade.ts` | `useAuditoria(consulta)`, `useExportar`, `useExcluirConta` | `GET /privacidade/auditoria`, `GET /privacidade/exportacao?formato=` (baixa o arquivo), `DELETE /me` |
| `useAdmin.ts` | `useAdminInstituicoes`, `useCriarInstituicao`, `useAlterarInstituicao`, `useAdminCategorias`, `useCriarCategoria`, `useAlterarCategoria`, `useRegrasCategorizacao`, `useCriarRegra`, `useExcluirRegra`, `useAdminUsuarios(consulta)`, `useAlterarUsuario`, `useMetricas` | As rotas `/admin` |

Invalidações: conectar, sincronizar, renovar e revogar invalidam resumo, comprometido, envelopes, alertas, conexões, contas e transações. Reclassificar invalida as quatro primeiras e as transações. Criar, alterar e excluir envelope invalidam as quatro. Marcar alerta invalida os alertas. Convidar invalida espaço e auditoria; remover membro invalida tudo, porque as conexões do membro são revogadas. Exportar invalida a auditoria. As escritas de admin invalidam a própria lista e o que depende dela.

### Componentes compartilhados para a etapa 7

| Componente | Props |
|---|---|
| `Carregando` | `rotulo?` (`role="status"`) |
| `EstadoVazio` | `titulo`, `descricao?`, `acao?` |
| `EstadoErro` | `erro` (mostra a `mensagem` da API), `titulo?`, `aoTentarDeNovo?` |
| `ConteudoDaConsulta` | `consulta` (resultado de `useQuery`), `vazio?(dados)`, `estadoVazio?`, `rotuloCarregando?`, `children(dados)`: os três estados de uma vez |
| `Cartao` | `titulo?`, `acoes?`, `className?`, `children` |
| `Botao` | `variante?` (`primaria`, `secundaria`, `perigo`, `fantasma`), `carregando?` e os atributos de `button` |
| `Campo` | `rotulo`, `erro?`, `dica?` e os atributos de `input`; o `label` e as descrições são ligados por `useId` |
| `CampoSelecao` | `rotulo`, `opcoes` (`{ valor, rotulo }`), `erro?`, `opcaoVazia?` e os atributos de `select` |
| `SeloStatus` | `tom?` (`neutro`, `marca`, `entrada`, `atencao`, `saida`), `children`; sempre com marcador e texto |
| `ValorDinheiro` | `centavos`, `tom?` (`automatico`, `neutro`, `entrada`, `saida`), `destaque?`, `className?`; usa `formatarReais` e, no automático, mostra negativo com sinal e em `saida-texto` |
| `CabecalhoPagina` | `titulo`, `descricao?`, `acoes?` |
| `Aviso` | `tom?` (`informacao`, `atencao`, `perigo`, `sucesso`), `titulo?`, `acao?`, `children`; o de perigo usa `role="alert"` |
| `Icone` | `nome` (`menu`, `fechar`, `sino`, `sair`, `informacao`, `atencao`, `sucesso`, `erro`), `className?`; SVG decorativo |
| `PaginaEmConstrucao` | `titulo`, `descricao`; sai quando a tela ganhar conteúdo |

Também: `rotulos.ts` (`ROTULO_PLANO`, `ROTULO_PAPEL_ESPACO`) e `validacao.ts` (`validarEmail`).

### Testes

| Arquivo | O que confere |
|---|---|
| `api/cliente.test.ts` | Envia o token; sem sessão não envia `Authorization`; monta a consulta sem parâmetros vazios; 204 devolve `undefined`; o corpo de erro vira `ErroApi` com código, mensagem e detalhes; erro fora do contrato usa a mensagem padrão; 401 apaga o token |
| `paginas/login/PaginaLogin.test.tsx` | Estado carregado (campos com `label`, tipos e link de cadastro); formulário vazio não chama a API; credencial recusada mostra a mensagem da API; login aceito guarda o token e abre o painel |
| `rotas.test.tsx` | Sem token vai para o login sem chamar a API; administrador em rota financeira vai para `/admin`; usuário comum em `/admin` vai para o painel; token recusado pela API volta para o login |
| `componentes/ValorDinheiro.test.tsx` | Negativo com sinal e cor `saida-texto`; positivo sem ela; tom de entrada |
| `App.test.tsx` | Sem sessão, a aplicação abre o login. Substitui o teste provisório da etapa 1, que conferia o texto do esqueleto |

Os testes não usam rede: `simularApi` troca o `fetch` global e falha se a tela chamar uma rota não prevista.

### Comandos de verificação e resultado

| Comando | Resultado |
|---|---|
| `npm run lint` | Passou, 0 erros e 0 avisos |
| `npm run typecheck` | Passou nos quatro workspaces |
| `npm test` | Passou: domain 269, fixtures 87, api 197 (Jest), web 19 (5 arquivos) |
| `npm run build` | Passou. O bundle do web tem um só arquivo JS; `EntrarComo` e `mocks/iniciar` não entram |
| `npm run build:demo` | Passou. `index.html` com `./assets/...` e os pedaços separados de `EntrarComo` e `mocks/iniciar` |
| `npx prettier --check .` | Sem diferença |
| `docker info` (uma vez, 15 s de limite) | Sem resposta do daemon |
| `npm run dev` | API na 3100 (sobe sem banco) e web na 5173, sem erro no console do Vite. `http://localhost:5173` respondeu 200 e `main.tsx`, `rotas.tsx` e o CSS foram servidos. O processo foi encerrado |
| `npm run dev:demo` | Web na 5173 em modo `demo`, sem erro no console do Vite. Abre em `/#/login` com os cinco botões "Entrar como". O processo foi encerrado |
| Navegador, modo completo, 360 px | Login sem rolagem horizontal (`scrollWidth` 360), fonte Inter aplicada, foco visível. Login enviado à API sem banco mostrou "Não foi possível entrar." com a mensagem de erro interno da API, o que confirma CORS e a conversão do erro |
| Navegador, área logada, 360 px e 1280 px | Conferida com o `fetch` da página trocado no console por respostas fixas, só para ver o layout sem banco: barra do topo com sino e contagem, menu compacto com navegação e "Sair" em 360 px; barra lateral e três cartões em 1280 px; livre negativo com sinal e em vermelho de texto; sem rolagem horizontal nas duas larguras. "Sair" apagou o token e voltou para o login |

### Decisões

**Roteador.** Data router do React Router 7: `createBrowserRouter` no modo completo e `createHashRouter` no `demo`, os dois com a mesma lista `rotas`, que os testes montam com `createMemoryRouter`. O `RouterProvider` vem de `react-router`, e não de `react-router/dom` (ver dificuldades).

**Onde ficam as diferenças de modo.** Só em três lugares, cada um com a comparação literal `import.meta.env.VITE_MODO === 'demo'`: `main.tsx` (MSW), `criarRoteador` em `rotas.tsx` e `PaginaLogin` (botões "Entrar como"). A comparação literal permite ao Vite descartar o ramo do outro modo: no build completo não entram o MSW, a tela "Entrar como" nem a carga dos usuários. Hooks, cliente e demais telas não leem o modo.

**"Entrar como".** Cada botão chama `useLogin` com o e-mail e a senha de demonstração do usuário da carga. No modo demonstração o handler de `POST /auth/login` da etapa 8 responde o token `demo.<usuarioId>`; a tela não monta o token por conta própria e continua sem saber como o login é resolvido.

**Tokens.** Nomes do `@theme` iguais aos de `standards.md`, sem acento: `bg-marca`, `text-entrada-texto`, `bg-atencao`, `text-saida-texto`, `bg-investimento`, `bg-fundo`, `bg-cartao`, `rounded-cartao`. Neutros pela escala `slate`. O âmbar só aparece em marcador, borda, ícone e fundo; o texto do selo de atenção é `slate-800`. O botão de perigo usa `saida-texto` como fundo, porque o branco sobre `#E5484D` não chega a 4,5:1.

**Sessão.** O token fica em `sessionStorage` e as mudanças avisam os assinantes. `RotaAutenticada` lê o token por `useToken`, então um 401 em qualquer chamada apaga o token e a própria guarda leva ao login, sem o cliente HTTP conhecer o roteador. Entrar, cadastrar e aceitar convite limpam o cache do TanStack Query antes de guardar o token novo, para um usuário não ver dado do anterior; sair limpa o cache depois de apagar o token.

**Papel do usuário na guarda.** `RotaFinanceira` e `RotaAdmin` decidem pelo `papelSistema` de `GET /me`, e não pelo payload do JWT, porque o token do modo demonstração (`demo.<usuarioId>`) não tem payload.

**Contagem de não lidos.** A API não tem contagem própria. `useAlertasNaoLidos` lê a primeira página de `GET /alertas` com `tamanho` 100 e conta os não lidos. Um espaço tem poucos alertas (3, 4 e 1 na carga), então a página basta.

**Endereço da API.** `VITE_API_URL`, com `/api/v1` quando a variável falta. O `.env` local do web foi criado a partir do `.env.example`, fora do git.

**Repetição de consultas.** Erro 4xx não é repetido; falha de rede e 5xx têm mais uma tentativa. Mutações não repetem.

### Dificuldades com as versões

- **`react-router/dom` no Vitest.** Com o `RouterProvider` de `react-router/dom`, o Vitest carregou duas cópias do contexto do roteador e `useRouteError` acusou "must be used within a data router". O `RouterProvider` de `react-router` não tem o problema; a diferença do pacote `/dom` é só o `flushSync`, que o projeto não usa.
- **Constante de modo entre módulos.** A primeira versão exportava `MODO_DEMO` de um módulo `modo.ts`. O build do Vite 8 não dobrou a constante entre módulos, e os pedaços de `EntrarComo` e do MSW apareceram no build completo. A comparação literal nos três lugares resolveu.
- Tailwind 4 (`@theme`, `@apply` na camada `base`), TanStack Query 5 e Vitest 5 funcionaram como na documentação, sem ajuste.

### Definições que faltaram

1. Contagem de alertas não lidos. Não há rota nem campo para isso; a contagem sai da primeira página, como descrito nas decisões.
2. Endereço da API no modo demonstração. `VITE_API_URL` é do modo completo. Como o Vite também lê o `.env` no modo `demo`, o endereço local pode aparecer lá; os handlers da etapa 8 devem casar o caminho com qualquer origem (`*/api/v1/...`).
3. Tela de cadastro sem confirmação de senha. A especificação pede só `{ nome, email, senha }`; não criei campo extra.

### Aceites com banco pendentes

O Docker não respondeu (`docker info` uma vez, sem resposta em 15 s) e, por instrução, não foi iniciado. Ficou sem conferir:

1. `npm run db:up`, `npm run db:migrate` e `npm run db:seed`.
2. Login pelo modo completo com um usuário de demonstração, pela tela e por `POST /auth/login`, e a página autenticada com os dados reais do seed.
3. Conferência visual da área logada com dados reais em 360 px e em 1280 px. O layout já foi conferido nas duas larguras com respostas fixas no navegador.
4. Login do administrador indo para `/admin` e sem acesso às rotas financeiras, com o banco.

## Etapa 7, telas prioritárias

Conexões, painel, comprometido detalhado e central de alertas. As demais telas da etapa 7 foram feitas em paralelo, em outra sessão.

### O que foi entregue

| Tela | Conteúdo |
|---|---|
| Conexões (`paginas/conexoes`) | Lista com instituição, selo de status, escopos, quem consentiu, data do consentimento, validade e última sincronização. Aviso "o consentimento expira em N dias" pela `verificarAvisoExpiracao` do domínio (15 dias ou menos, R6). Conexão `EXPIRADA` com aviso de dados desatualizados e sem o botão de sincronizar. Sincronizar para qualquer membro; renovar (prazo de 3, 6 ou 12 meses) e revogar só para quem consentiu. Para o outro membro os dois botões ficam desabilitados, com a explicação ligada por `aria-describedby`. Revogar abre uma confirmação que explica o efeito da R5. Recusa da API em qualquer ação aparece no próprio cartão |
| Conectar | Formulário na própria tela: instituição do catálogo em botões de opção (as que já têm conexão `ATIVA` aparecem desabilitadas, com "Já conectada"), escopos em caixas de seleção (ao menos um), prazo de 3, 6 ou 12 meses. `LIMITE_PLANO` mostra o aviso "Limite do plano Free" com a mensagem da API, que indica o Norte+. No sucesso o formulário fecha, a lista mostra a conexão nova e os hooks invalidam resumo, comprometido, alertas e contas |
| Painel (`paginas/painel`) | Saldo consolidado, comprometido em 30 dias e livre para gastar (negativo com sinal e em `saida-texto`, com uma frase que explica o negativo). Saldo por instituição e por tipo de conta em gráfico de barras do Recharts 3, com as cores dos tokens por variável CSS, e os mesmos números em tabela junto do gráfico. Cartões com apelido, fatura aberta e limite. Aviso de conexões desatualizadas, atalhos para comprometido, alertas e conexões, e estado vazio que leva a conectar |
| Comprometido (`paginas/comprometido`) | Campo da janela em dias (1 a 90, padrão 30, conferido antes de chamar a API), total da API em destaque e as listas de faturas, parcelas futuras e assinaturas, cada item com descrição, data, valor e apelido da conta vindo de `GET /contas` |
| Alertas (`paginas/alertas`) | Lista paginada (20 por página) com tipo, mensagem, data, selo "Não lido" e borda de marca nos não lidos, "Lido" nos demais, botão de marcar como lido ou como não lido e estado vazio |

Todas as telas têm carregando, vazio e erro com "Tentar de novo" pelo `ConteudoDaConsulta`.

### Mudanças em arquivos compartilhados

| Arquivo | Mudança |
|---|---|
| `componentes/rotulos.ts` | Acrescentados `ROTULO_ESCOPO`, `ROTULO_TIPO_INSTITUICAO`, `ROTULO_TIPO_CONTA`, `ROTULO_STATUS_CONEXAO` e `ROTULO_TIPO_ALERTA`. Os dois rótulos que já existiam não mudaram |
| `componentes/formatarDatas.ts` (novo, com teste) | `formatarData` ("2026-12-15" vira "15/12/2026") e `formatarDataDoInstante`, que passa a data e hora da API por `converterInstanteEmData` do domínio, no dia de São Paulo |

`api/`, `rotas.tsx` e `testes/` ficaram como estavam.

### Testes

| Arquivo | O que confere |
|---|---|
| `paginas/conexoes/PaginaConexoes.test.tsx` | Lista carregada com datas e quem consentiu; aviso de expiração em 5 dias; conexão expirada sem sincronizar; renovar e revogar indisponíveis para quem não consentiu; revogação só depois da confirmação; conectar com sucesso, com o corpo enviado; escopo obrigatório; `LIMITE_PLANO` com a indicação do Norte+; recusa da API numa ação; erro ao carregar |
| `paginas/painel/PaginaPainel.test.tsx` | Valores carregados; tabelas por instituição e por tipo; livre negativo do Marcos (-56980) como "-R$ 569,80" em `text-saida-texto`; aviso de conexão desatualizada; estado vazio; erro |
| `paginas/comprometido/PaginaComprometido.test.tsx` | Total e as três listas com data e apelido; a janela escolhida vai para a API; janela fora de 1 a 90 não chama a API; erro |
| `paginas/alertas/PaginaAlertas.test.tsx` | Tipo, mensagem, data e marcador de não lido; marcar como lido envia `PATCH` com `{ lido: true }`; estado vazio; erro |
| `componentes/formatarDatas.test.ts` | Formato da data, data inválida e virada de dia em São Paulo |

A tela de conexões fixa o relógio só para `Date` (`vi.useFakeTimers({ toFake: ['Date'] })`), porque o aviso de expiração depende de hoje.

### Comandos de verificação e resultado

| Comando | Resultado |
|---|---|
| `npm run lint` | Passou, 0 erros e 0 avisos |
| `npm run typecheck` | Passou nos quatro workspaces |
| `npm test` | Passou: api 197, web 77 (13 arquivos, com os da outra sessão), domain 269, fixtures 87 |
| `npm run build` | Passou. O aviso do Vite sobre pedaço maior que 500 kB apareceu com a entrada do Recharts; é aviso, não erro |
| `npx prettier --check .` | Sem diferença |
| `docker info` (limite de 15 s) | Sem resposta do daemon |
| Navegador, 360 px e 1280 px | Vite numa porta própria, com o `fetch` da página trocado por respostas fixas (dados no formato do Marcos, uma conexão expirada, uma de outro membro e a recusa `LIMITE_PLANO`). `scrollWidth` igual à largura da janela no painel, em conexões, no comprometido e nos alertas, nas duas larguras. Gráficos desenhados, livre negativo em vermelho de texto, aviso de limite no formulário. O processo do Vite foi encerrado |

### Decisões

**Revogar e renovar para o outro membro.** Os botões aparecem desabilitados, com a explicação "Só {nome}, que deu o consentimento, pode renovar ou revogar esta conexão." Se a API recusar mesmo assim, a mensagem dela aparece no cartão.

**Conexão revogada.** Continua na lista, como histórico, sem ações. Expirada não mostra "Sincronizar", porque a API responde 409; renovar continua disponível para quem consentiu.

**Confirmação de revogação.** Um bloco dentro do cartão, com o efeito da R5 em lista e os botões "Confirmar revogação" e "Cancelar". Não há biblioteca de diálogo, e o `<dialog>` modal não roda no jsdom.

**Gráfico.** Barras horizontais, uma por instituição ou por tipo, com o nome no eixo e a tabela ao lado; a cor não é o único sinal. O gráfico fica em `aria-hidden` e sem `accessibilityLayer`, porque a tabela já leva os números ao leitor de tela e ao teclado. Cores por `var(--color-marca)`, `var(--color-entrada)` e `var(--color-investimento)`, e os marcadores da tabela pelas classes dos mesmos tokens.

**Prazo padrão.** O formulário de conectar e o de renovar começam em 12 meses.

**Janela do comprometido.** Só muda ao enviar o campo, para não chamar a API a cada tecla.

### Definições que faltaram

1. Formatação de data para a tela. O domínio não tem; `formatarDatas.ts` do web só reordena o texto da data, depois de `converterInstanteEmData`. A última sincronização aparece só com a data.
2. Subtotais do comprometido. `GET /comprometido` não devolve subtotal por grupo, e somar na tela seria recalcular. Cada grupo mostra a quantidade de itens e o total geral vem da API.
3. Conta de um item do comprometido que não aparece em `GET /contas`. A tela mostra "Conta não encontrada".

### Aceites com banco pendentes

O Docker não respondeu e não foi iniciado. Ficou sem conferir no modo completo o fluxo "conectar a quarta instituição da Camila e ver o painel mudar": entrar como Camila, conectar a Carteira Trocado pela tela, ver o saldo consolidado e o livre para gastar mudarem no painel e rodar `npm run db:seed` de novo. O fluxo está coberto com `fetch` simulado nos testes de conexões.

## Etapa 7, telas secundárias

Extrato, envelopes, espaço e convite, central de privacidade e administração. Foram feitas em paralelo com as telas prioritárias, em outra sessão, sem mexer em `componentes/`, `api/`, `rotas.tsx` nem `testes/`.

Commits: `c131a46` (extrato), `5147934` (envelopes), `a721ccd` (administração), `85ed6df` (espaço e convite), `8eb513a` (privacidade), `5270155` (troca dos auxiliares de data e de rótulo pelos compartilhados), `d7386ec` (rótulo do link do convite em 360 px) e o deste registro.

### O que foi entregue

| Tela | Conteúdo |
|---|---|
| Extrato (`paginas/extrato`) | Lista paginada de 20 em 20 com data, descrição, conta, instituição, categoria e valor. Entrada e saída têm o rótulo escrito, o sinal e a cor de texto do token. Selo "Parcela n/total" e selo "Categoria manual". Filtros por busca `q`, conta, categoria, `de` e `ate`, aplicados ao enviar e com volta à página 1; período invertido é recusado antes de chamar a API. Cada transação tem um seletor de categoria que envia `PATCH /transacoes/{id}` na troca, com aviso de sucesso ou com a mensagem da API |
| Envelopes (`paginas/envelopes`) | Seletor de mês (`AAAA-MM`, padrão no mês corrente por `obterHoje` e `obterMes`, botões de mês anterior e seguinte por `somarMeses`) e o título com o mês por extenso. Cada envelope mostra consumo, limite, percentual escrito, selo da faixa e barra com `role="progressbar"`. A cor sai de `obterMaiorFaixaPorPercentual`: verde abaixo de 70, âmbar em 70 e 90, vermelho em 100. Criar (categoria, mês, limite em reais), alterar o limite em linha e excluir com confirmação. O 409 de duplicado aparece com a mensagem da API |
| Espaço (`paginas/espaco`) | Nome e plano, membros com papel e marca "(você)", convites com status e validade. O titular de um espaço Norte+ convida por e-mail e vê o link do convite pendente, com botão de copiar. No Free aparece a indicação do Norte+ no lugar do formulário, e um `LIMITE_PLANO` vindo da API mostra a mesma indicação com a mensagem. Com dois membros ou com convite pendente o formulário dá lugar a uma frase que explica o motivo. O segundo titular não vê convidar nem remover. Remover o segundo titular pede confirmação que explica a revogação das conexões dele e o espaço Free novo |
| Aceite de convite (`paginas/convite`) | Rota pública `/convite/:token`. Sem sessão: nome e senha (mínimo de `TAMANHO_MINIMO_SENHA`, por `validarSenha`) e o link "Entre para aceitar", que volta ao convite depois do login. Com sessão: mostra quem está aceitando, avisa que o espaço atual será apagado e aceita com corpo vazio. 404, 409 e 403 aparecem com um título próprio e a mensagem da API. No sucesso o hook guarda o token novo e a tela vai para o painel do espaço compartilhado |
| Privacidade (`paginas/privacidade`) | Consentimentos com instituição, escopos, quem consentiu, data do consentimento, validade e status. Revogar só para quem consentiu, com confirmação que explica a R5; para o outro membro aparece quem pode revogar. Exportar em JSON e em CSV. Trilha de auditoria paginada com ação, detalhe, quem ("uma conta excluída" quando o usuário é nulo) e data e hora. Excluir a conta pede que se digite EXCLUIR e explica o efeito da R15 para o caso de quem está na sessão, decidido por `decidirExclusaoConta` com a quantidade de membros de `GET /espaco`. Depois da exclusão a tela vai para o login |
| Administração (`paginas/admin`) | Métricas em texto (usuários, conexões por instituição e taxa de categorização automática). Usuários paginados, sem dado financeiro, com bloquear e desbloquear e com o plano do espaço; a mensagem de erro da API, como o 409 de administrador, aparece no próprio usuário. Instituições com criar, editar, ativar e desativar. Categorias com criar e editar. Regras na ordem de `ordem`, com criar e excluir com confirmação |

Todas as telas têm carregando, vazio e erro com "Tentar de novo" pelo `ConteudoDaConsulta`.

Auxiliares dentro das pastas das telas, usados por mais de uma delas: `envelopes/Confirmacao.tsx` (confirmação em linha para ações destrutivas, com foco ao abrir), `extrato/Paginacao.tsx` (anterior e próxima para respostas paginadas), `envelopes/valorEmReais.ts` (lê "1.200,50" e devolve centavos inteiros por `converterDecimalEmCentavos`) e `privacidade/formatarDataHora.ts`.

### Testes

| Arquivo | O que confere |
|---|---|
| `extrato/PaginaExtrato.test.tsx` | Lista com rótulo de entrada e saída, sinal, cor, parcela e categoria manual; erro ao carregar; reclassificar envia `PATCH` com `{ categoriaId }`; erro ao reclassificar; filtros na consulta; período invertido |
| `envelopes/PaginaEnvelopes.test.tsx` | Envelope em 92% com o percentual escrito, a faixa em texto e a barra de atenção; 109% com a barra de saída; erro ao carregar; criar envia `limiteCentavos` 120050 para "1.200,50"; 409 de duplicado; limite inválido não chama a API; alterar envia `PATCH`; excluir só depois da confirmação |
| `envelopes/valorEmReais.test.ts` | Conversão de reais digitados em centavos e recusa de texto inválido |
| `espaco/PaginaEspaco.test.tsx` | Nome, plano, membros, convites e validade; erro ao carregar; segundo titular sem convidar nem remover; link do convite depois de criar; Free com a indicação do Norte+; `LIMITE_PLANO` da API; remoção só depois da confirmação |
| `convite/PaginaConvite.test.tsx` | Formulário sem sessão; senha curta não chama a API; aceite com nome e senha guarda o token e abre o painel; 404 e 409 com a mensagem; aceite com sessão envia corpo vazio; 403 com a mensagem |
| `privacidade/PaginaPrivacidade.test.tsx` | Consentimentos e auditoria; erro ao carregar; revogar só para quem consentiu e com confirmação; exportar CSV; exclusão exige digitar a confirmação, chama `DELETE /me`, apaga o token e abre o login; texto da R15 com outro membro |
| `admin/PaginaAdmin.test.tsx` | Métricas em texto e usuários; erro nas métricas; alterar plano envia só `{ plano }`; 409 ao lado do usuário; bloquear e desbloquear; desativar instituição; criar instituição com validação; editar categoria; criar regra com `ordem` inteira; excluir regra com confirmação |

São 61 testes nos 7 arquivos destas telas.

### Comandos de verificação e resultado

| Comando | Resultado |
|---|---|
| `npm run lint` | Passou, 0 erros e 0 avisos |
| `npm run typecheck` | Passou nos quatro workspaces |
| `npm test` | Passou: api 197 (Jest), web 107 (17 arquivos, com os da outra sessão), domain 269, fixtures 87 |
| `npm run build` | Passou |
| `npx prettier --check .` | Sem diferença |
| `docker info` (uma vez, 15 s de limite) | Sem resposta do daemon |
| Navegador, 360 px e 1280 px | Vite na porta 5174, com o `fetch` da página trocado por respostas fixas. Extrato, envelopes, espaço, privacidade, aceite de convite e administração sem rolagem horizontal nas duas larguras. A primeira conferência achou rolagem no espaço em 360 px: o rótulo do link levava o e-mail convidado, que não quebra linha. O rótulo passou a ser "Link do convite". O processo do Vite foi encerrado |

### Decisões

**Link do convite.** A tela monta o endereço com `useHref('/convite/<token>')` sobre `window.location.href`. No roteador por hash o resultado é `#/convite/<token>`, então o link vale no modo demonstração em qualquer subcaminho, sem a tela ler o modo. O link só aparece para o titular e só para o convite pendente.

**Convite no plano Free.** A tela usa `permitirConvite` do domínio para mostrar a indicação do Norte+ antes de qualquer chamada, com `MENSAGEM_LIMITE_CONVITE`. O `LIMITE_PLANO` da API também é tratado, para o caso de o plano mudar com a tela aberta.

**Limite em reais.** O campo aceita "800", "800,5", "1.200,00" e "1200.00". O texto vira o formato decimal do banco e passa por `converterDecimalEmCentavos`, sem ponto flutuante.

**Barra do envelope.** A largura vem de `style={{ width }}` com o percentual limitado a 100, porque um valor que muda com a API não tem classe no Tailwind sem valor arbitrário. A cor continua nas classes dos tokens.

**Confirmações.** Blocos em linha, como na tela de conexões, porque não há biblioteca de diálogo e o `<dialog>` modal não roda no jsdom. A exclusão de conta pede a palavra EXCLUIR digitada.

**Data e hora da auditoria.** As outras datas usam `componentes/formatarDatas.ts`. A auditoria mostra também a hora, por `Intl.DateTimeFormat` com o fuso `FUSO_HORARIO` do domínio; é só apresentação de um instante que a API já devolveu.

**Aceite com cadastro.** A navegação depois do aceite usa a promessa de `mutateAsync`, porque guardar o token troca o formulário de cadastro pela tela de quem tem sessão antes de o retorno da mutação rodar.

**Plano do administrador.** A lista de usuários não oferece o seletor de plano para quem não tem espaço. O 409 da API aparece no próprio usuário se acontecer.

### Definições que faltaram

1. Formatação de data e hora para a tela. O domínio só tem a data do dia; a hora da auditoria sai de `Intl.DateTimeFormat`, como descrito nas decisões.
2. Confirmação forte da exclusão de conta. A especificação não diz qual; escolhi digitar EXCLUIR.
3. Cópia do link do convite sem permissão de área de transferência. A tela avisa e o link fica num campo só de leitura, que seleciona o texto ao receber o foco.

### Sugestões para arquivos compartilhados

Nenhum defeito impediu as telas. Ficam como sugestão para quem cuida de `componentes/`: levar `Confirmacao` e `Paginacao` para lá, porque já são usados por mais de uma tela (a de conexões tem a própria confirmação), e `formatarDataHora` para junto de `formatarDatas.ts`.

### Aceites com banco pendentes

O Docker não respondeu e não foi iniciado. Ficou sem conferir no modo completo, com o seed:

1. Extrato com as transações reais, filtros e reclassificação gravando `categoria_manual`.
2. Envelopes da Camila (92%) e do Rodrigo (109%) com os percentuais da API, criar, alterar e excluir.
3. Convite do Rodrigo e da Camila, link aberto em outra sessão, aceite com cadastro e com conta existente, e remoção do segundo titular.
4. Revogação, exportação real em JSON e CSV, trilha de auditoria e exclusão de conta.
5. Administração com o usuário admin: métricas, usuários, plano, instituições, categorias e regras.

## Etapa 8: modo demonstração

### O que foi entregue

| Commit | Conteúdo |
|---|---|
| `8629fd6` | Limpeza antes dos handlers: `PaginaEmConstrucao` saiu (nenhuma referência); `Confirmacao` e `Paginacao` foram para `componentes/`, com os imports das cinco e das três telas que os usam; `formatarDataHora` entrou em `componentes/formatarDatas.ts`, com teste |
| `5b50f3e` | Regras que estavam em services da API foram para o domínio, com teste, e a API passou a usá-las: `ordenarMembros`, `ordenarConvites`, `ordenarAlertas` (criadoEm decrescente e depois chave), `ordenarAuditoria` (criadoEm decrescente e depois id), `validarAceiteNovoUsuario`, `validarAlteracaoUsuarioAdmin` e `montarMetricas`. `extrairEstadoFinanceiro` aceita o catálogo do próprio estado, para os nomes alterados pelo administrador no modo demonstração |
| `e30736f` | `apps/api/src/testes/`: banco em memória com todos os repositories do Prisma, `criarAplicacaoEmMemoria` (a API de verdade sobre HTTP, com guards, pipes, filtro, services e JWT) e uma suíte de fumaça com os valores das personas |
| `bbbeee1` | `apps/web/public/mockServiceWorker.js` gerado por `npx msw init apps/web/public --no-save` (MSW 3.0.11) e `src/mocks/`: estado da aba, handlers das 40 rotas por recurso, inicialização do worker e o botão "Reiniciar demonstração"; testes dos handlers com `setupServer` |
| `396a11a` | Contrato entre handlers e API: cenários compartilhados em `@norte/fixtures/contrato`, executados pelos dois lados |
| `7f5c586` | Build sem aviso: bibliotecas em pedaços próprios (React e Recharts) e ícone embutido no `index.html`, que tirou o 404 de `favicon.ico` do console |

Arquivos de `apps/web/src/mocks/`:

| Arquivo | Conteúdo |
|---|---|
| `estado.ts` | Tabelas da aba a partir de `montarEstadoDeDemonstracao`, leitura do estado financeiro na mesma ordem dos repositories da API, recálculo de alertas por upsert na chave (atualiza só a mensagem, nunca `lido`) e as respostas com nomes de exibição |
| `demonstracao.ts` | Classe `Demonstracao`: estado, geradores de id, hoje por `obterHoje`, `recalcularAlertas` e `reiniciar`. A carga inicial recalcula os alertas dos três espaços, como o seed |
| `http.ts` | Caminho `*/api/v1/...`, corpo de erro por `montarErroResposta`, token `demo.<usuarioId>` e as checagens do guard: `avaliarSessao`, usuário ativo e membro, `avaliarAcessoFinanceiro` e `avaliarAcessoAdmin` |
| `operacoes.ts` | Escritas usadas por mais de um recurso, na ordem dos services: `EXPIRADA` e `EXPIRADO`, R5, exclusão por inteiro da R15 e remoção do espaço |
| `handlers/*.ts` | Autenticação, conexões, leituras e escritas financeiras, espaço e convites, privacidade e admin. O último handler responde 404 `NAO_ENCONTRADO` a qualquer outro pedido para `/api/v1` |
| `iniciar.tsx` | Registra o worker e devolve o botão de reinício para `main.tsx` |
| `ControleDemonstracao.tsx` | Botão fixo "Reiniciar demonstração": restaura a carga e chama `resetQueries` do TanStack Query |

Os handlers recalculam os alertas depois de conectar, sincronizar, renovar, revogar, reclassificar, criar e alterar envelope, remover membro e excluir conta com outro membro. Gravam `EXPIRADA` na sincronização e na leitura da lista de conexões. Não há agendador.

### Comandos e resultado

| Comando | Resultado |
|---|---|
| `npm run lint` | Passou, 0 erros e 0 avisos |
| `npm run typecheck` | Passou nos quatro workspaces |
| `npm test` | Passou: api 231 (23 suítes Jest), web 145 (19 arquivos), domain 279, fixtures 88. O aviso do Node sobre `--experimental-vm-modules` no Jest continua, como nas etapas anteriores |
| `npm run build` | Passou sem aviso. Nenhum pedaço com `setupWorker`, handlers ou carga (procura por `setupWorker` e por uma descrição da carga nos `.js` gerados), e sem `mockServiceWorker.js` em `dist` |
| `npm run build:demo` | Passou sem aviso. `index.html` com `./assets/...`, `mockServiceWorker.js` na raiz de `dist`, o MSW e os handlers num pedaço separado |
| `npx prettier --check .` | Sem diferença |
| `docker info` (uma vez, 15 s) | Sem resposta do daemon. Os aceites com banco das etapas 5, 6 e 7 continuam pendentes |

### Conferência no navegador

O painel de navegador do aplicativo não registra service worker: `navigator.serviceWorker.register` falha com "An unknown error occurred when fetching the script" para qualquer script, inclusive um `sw.js` de uma linha servido por outro servidor, e o pedido do script nem chega ao servidor. A extensão do Chrome não estava conectada. A conferência foi feita no Chrome instalado, em modo headless, comandado por um script em Node puro com o DevTools Protocol (cliques por JavaScript nos botões e links, capturas de tela), fora do repositório.

`npm run dev:demo`, em `http://localhost:5173/`, sem API e sem banco:

| Passo | Visto |
|---|---|
| Login | Cinco botões: "Entrar como" Camila Duarte, Rodrigo Pires, Letícia Pires, Marcos Leal e Admin Norte |
| Camila | Consolidado R$ 36.250,00, comprometido R$ 1.701,50, livre R$ 1.248,50, 3 alertas não lidos |
| Rodrigo e Letícia | R$ 10.870,00, R$ 1.635,20, R$ 4.234,80, 4 alertas |
| Marcos | R$ 1.430,30, R$ 2.000,10, -R$ 569,80 em vermelho de texto, 1 alerta |
| Admin | Vai para a tela de administração |
| Camila conecta a Carteira Trocado pela tela | Consolidado R$ 36.495,80 e livre R$ 1.494,30 (mais R$ 245,80 da carga padrão), comprometido igual; a conexão aparece na lista |
| 360 px | `scrollWidth` 360, botão de reinício no canto sem cobrir o fim da página |
| Recarregar | Volta a R$ 36.250,00 e a sessão continua em `#/` |
| Conectar de novo e "Reiniciar demonstração" | Volta a R$ 36.250,00 com o aviso "Demonstração reiniciada com a carga inicial." |
| Link do convite | `http://localhost:5173/#/convite/<token>` |
| Exportar CSV | Sem erro na tela |
| Token inválido | O 401 apaga o token e leva a `#/login` |
| Console | Só o 401 provocado pelo passo do token inválido (e as mensagens informativas do React em desenvolvimento) |
| Rede | Nenhuma requisição para fora de `http://localhost:5173` |

Build servido em subcaminho: `apps/web/dist` copiado para `site/norte-mvp/` no diretório de rascunho e `site/` servido por um servidor estático em `node:http`, na porta 4173. Em `http://localhost:4173/norte-mvp/` os mesmos passos deram os mesmos valores de cada persona, o mesmo antes e depois da Camila (R$ 36.250,00 e R$ 1.248,50 para R$ 36.495,80 e R$ 1.494,30), 360 px sem rolagem horizontal, recarga com a carga inicial e a sessão válida, o botão de reinício, o link do convite em `http://localhost:4173/norte-mvp/#/convite/<token>` e o retorno ao login no 401. O servidor registrou 43 pedidos, todos de arquivos sob `/norte-mvp/`, nenhum para `/api/v1`: tudo o que foi para a API ficou no service worker. Console só com o 401 provocado. Os processos iniciados (Vite, servidor estático e Chrome headless) foram encerrados.

### Decisões

**Registro do worker em subcaminho.** `worker.start({ serviceWorker: { url: BASE_URL + 'mockServiceWorker.js', options: { scope: BASE_URL } } })`. Com `base: './'`, o script e o escopo são relativos ao `index.html`, então o site funciona em `/` e em qualquer subcaminho. `main.tsx` só monta a aplicação depois de `start` resolver. O endereço da API no modo demonstração é `./api/v1` (`.env.demo`), relativo ao `index.html`; os handlers casam `*/api/v1/...` com qualquer origem.

**Pedido sem handler.** O último handler responde 404 `NAO_ENCONTRADO` para qualquer `/api/v1/*`, como a API faz com rota inexistente, e `onUnhandledFrame: 'bypass'` deixa passar só os arquivos do site.

**Build completo.** O MSW, os handlers e a carga continuam atrás do import dinâmico da comparação literal em `main.tsx`. `publicDir` só vale no modo `demo`, porque `public/` guarda só o worker.

**Botão "Reiniciar demonstração".** Fica no lugar da inicialização do MSW: `iniciarModoDemonstracao` devolve o componente, e `main.tsx` o passa a `App` em `extras`, renderizado dentro do `QueryClientProvider`. `App` não sabe o modo, só renderiza o que recebe. Assim as diferenças continuam nos três lugares da ADR-05 e o layout não ganha uma quarta checagem. O botão restaura a carga e chama `resetQueries`, que limpa o cache e refaz as consultas abertas. A sessão continua, porque os ids da carga são fixos.

**Token e guard.** O token `demo.<usuarioId>` não traz o espaço. O handler confere o usuário, o status e se ele é membro de algum espaço, e usa o espaço e o papel atuais. Por isso o membro removido continua com sessão válida no seu espaço novo, enquanto na API o token antigo responde 401 (ver definições que faltaram).

**Estratégia da comparação entre handlers e API.** Sem banco e sem importar um app no outro (ADR-02):

1. `@norte/fixtures/contrato` (`packages/fixtures/src/contrato/`) tem 11 cenários e 243 passos HTTP em `cenarios.json`, o executor (`executar.ts`) e as respostas esperadas em `respostas.json`.
2. Na API (`apps/api/src/testes/contrato.spec.ts`), a aplicação Nest de verdade (AppModule, guards, `ValidationPipe`, filtro de erro, services, JWT) roda sobre HTTP com o banco em memória, carregado com `montarEstadoDeDemonstracao`. O relógio fica em 2026-12-15T15:00:00Z e avança um segundo por passo. Os ids vêm de contadores, e o `randomUUID` do `ConexaoService` segue o mesmo contador dos handlers.
3. No web (`apps/web/src/mocks/contrato.test.ts`), os mesmos handlers do navegador rodam no `setupServer` de `msw/node`, com o mesmo relógio e os mesmos contadores.
4. Os dois lados normalizam do mesmo jeito: tokens de acesso e de convite viram `<token>`, ids gerados viram `<id:n>` pela ordem em que aparecem, e o tipo da resposta vira `json`, `csv` ou `vazio`. Cada lado compara a lista inteira (passo, status, tipo e corpo) com `respostas.json`. Se os dois batem com o mesmo arquivo, devolvem o mesmo contrato.
5. `ATUALIZAR_CONTRATO=1` no teste da API grava o arquivo a partir da API, que é a referência. Uma mudança proposital num valor do arquivo faz o teste do web falhar.

O que é comparado, rota por rota: as 40 rotas da tabela de `docs/arquitetura/arquitetura.md` e a rota inexistente. Isso inclui sucesso e erro de `GET /me`, `DELETE /me` (único membro, com outro membro e administrador), cadastro (201, e-mail repetido, senha curta), login (certo, senha errada, sem senha, bloqueado, conta excluída), as leituras das quatro personas (resumo, comprometido em 30 e 90 dias, envelopes do mês e de outro mês, alertas paginados, conexões, contas, extrato com busca, filtros e páginas, espaço e auditoria), conectar, sincronizar duas vezes, renovar (6 meses, prazo inválido, revogada), revogar (R5 com os alertas de fatura e o alerta novo da fatura do Timbira), conexão repetida, instituição inexistente, escopos vazios, R2 no Marcos e na renovação de uma `EXPIRADA`, R4, R6 com a passagem do tempo, R1 (404 de conexão, alerta e conta de outro espaço), reclassificação com o recálculo, envelopes (criar, repetido, categoria inexistente, entrada inválida, alterar limite com os alertas novos, excluir com os alertas, 404 depois), espaço e convite (R3 inteira: Free, segundo titular, dois membros, pendente, aceite sem conta, aceite com conta e espaço único, e-mail diferente, já aceito, token inexistente), remoção do segundo titular, exportação JSON e CSV com a auditoria, formato inválido ou ausente, e toda a administração (instituições, categorias com nome repetido, regras, usuários, plano e bloqueio, métricas). As mensagens de erro e os `detalhes` também são comparados.

O que não é comparado: o conteúdo dos tokens (JWT e `demo.<id>`) e do token de convite; os valores dos ids gerados, só a posição de cada um; o `content-type` exato, só a família; a validação completa dos DTOs fora dos casos dos cenários (os handlers validam só os campos obrigatórios e as regras); o token antigo do membro removido; o comportamento em outros dias do ano, que os testes de `packages/fixtures` já cobrem com as funções do domínio. O banco em memória da API não reproduz rollback de transação nem chaves estrangeiras; os services não dependem disso nos cenários.

**Testes de regra dos handlers** (`apps/web/src/mocks/handlers.test.ts`, 25 testes): valores das quatro personas com hoje fixo (Camila 3625000, 170150, 124850, envelope 73600 e 92, 3 alertas; Rodrigo e Letícia 1087000, 163520, 423480, 131460 e 109, 4 alertas; Marcos 143030, 200010, -56980, 1 alerta), quebras e itens do comprometido da Camila, R2 no Marcos, R4, R5, sincronização idempotente no mesmo dia e dez dias depois, R6 com renovação, o fluxo da etapa 7 (a Carteira Trocado soma o saldo da carga padrão ao consolidado e ao livre), reclassificação que cria o alerta de 100%, `lido` preservado no recálculo, convite e aceite com login depois, R3 no Free e no segundo titular, remoção do segundo titular, R15 com outro membro e com único membro, isolamento (404), administrador 403 em rota financeira e usuário comum 403 em `/admin`, 401 sem token, com token inválido e bloqueado, rota inexistente, reinício da demonstração e exportação.

### Dificuldades com o MSW 3

- `onUnhandledRequest` virou `onUnhandledFrame` no MSW 3, com o callback recebendo `{ frame, defaults }`. A documentação de `worker.start()` e os tipos de `msw/browser` confirmam.
- O padrão de `serviceWorker.url` é `/mockServiceWorker.js`, absoluto. Num subcaminho ele aponta para a raiz do domínio, por isso o caminho e o escopo usam o `BASE_URL`.
- O MSW 3 traz um plugin de Vite (`msw/vite`) que serve e emite o worker. Ele não foi usado: a especificação pede o `mockServiceWorker.js` versionado em `public/`.
- Os testes com `setupServer` rodam no ambiente `node` do Vitest (`// @vitest-environment node`); o preparo comum dos testes passou a tolerar a falta de `sessionStorage`.
- O painel de navegador do aplicativo não registra service worker, como descrito na conferência.
- O Vite 8 avisou que `advancedChunks` está obsoleto; a configuração usa `codeSplitting`.

### Definições que faltaram

1. Token do modo demonstração sem espaço. `demo.<usuarioId>` não carrega o espaço, então o guard dos handlers não consegue reproduzir o 401 do token antigo do membro removido. No modo demonstração o membro removido continua com sessão, já no espaço novo.
2. Convites em memória. O link do convite vale só na aba que o criou: recarregar a página ou abrir o link em outra aba começa da carga inicial, em que o convite não existe, e o aceite responde 404.
3. Usuários cadastrados em memória somem ao recarregar. A sessão deles termina com 401 e a tela volta ao login.
4. A senha de quem se cadastra no modo demonstração fica em texto na memória da aba, porque o handler não tem Argon2. Ela não sai da aba.

### Pendências

- Aceites com banco das etapas 5, 6 e 7, quando o Docker responder: os itens listados nas seções delas, inclusive o fluxo da Camila no modo completo.
- O passo de humanização dos textos deste arquivo, pedido nas instruções locais, não rodou: a ferramenta não estava disponível nesta sessão.

## Pendências para as próximas etapas

- Etapa 5: os aceites com banco listados na seção da segunda metade, quando o Docker responder.
- Etapa 6: os aceites com banco listados na seção da etapa 6.
- Etapa 7: o fluxo "conectar a quarta instituição da Camila e ver o painel mudar" no modo completo e os aceites com banco das telas secundárias.
- Etapa 4: o usuário roda `npm run db:reset` no terminal, porque o Prisma não aceita `migrate reset` vindo de um agente sem consentimento explícito.
- Etapa 9: README, workflow do GitHub Actions e conferência a partir de um clone limpo.
- Os avisos do Node sobre `--experimental-vm-modules` no Jest continuarão até a API deixar o Jest ou o Node tornar o recurso estável.
