# Progresso da implementação do Norte

## Estado das etapas

| Etapa | Estado |
|---|---|
| 1. Esqueleto do monorepo | Concluída, aguardando revisão e commit |
| 2. `packages/domain` | Concluída, aguardando revisão e commit |
| 3. `packages/fixtures` | Concluída, aguardando revisão e commit |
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

## Pendências para as próximas etapas

- A etapa 4 precisa criar `prisma.config.ts` e o `schema.prisma`. Antes, consultar a documentação do Prisma 7 sobre o adapter e a configuração, porque o `db:migrate` e o `db:reset` dependem disso.
- O modo demonstração (etapa 8) precisa gerar `public/mockServiceWorker.js` com o MSW 3.
- Os avisos do Node sobre `--experimental-vm-modules` no Jest continuarão até a API deixar o Jest ou o Node tornar o recurso estável.
