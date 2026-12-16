# Convenções de código e estilo do Norte

Estas convenções valem para os quatro workspaces: `apps/api`, `apps/web`, `packages/domain` e `packages/fixtures`. As regras de negócio estão em `business-rules.md`, as decisões de arquitetura em `architecture.md` e as versões em `tech-stack.md`.

## Idioma

- Termos do domínio ficam em português sem acento e sem cedilha: `Conexao`, `Transacao`, `Espaco`, `limiteCentavos`.
- Sufixos e termos técnicos ficam em inglês: `ConexaoService`, `ConexaoController`, `ConexaoRepository`, `CriarConexaoDto`, `JwtGuard`.
- Comentários de código e nomes de teste em português. Exemplo de nome de teste: `it('recusa a terceira conexao em espaco Free')`.
- Textos de tela e mensagens de erro em português do Brasil, com acentos.
- Commits em inglês, no padrão Conventional Commits: `feat(api): add connection renewal endpoint`.
- Branches no formato `tipo/descricao-curta`: `feat/renovar-conexao`, `fix/calculo-comprometido`.

## Nomes

| O que | Regra | Exemplo |
|---|---|---|
| Arquivo da API | kebab-case com o papel como sufixo | `conexao.service.ts`, `criar-conexao.dto.ts` |
| Arquivo de teste da API (Jest) | mesmo nome com `.spec.ts`, ao lado do arquivo testado | `conexao.service.spec.ts` |
| Arquivo de componente React | PascalCase, um componente por arquivo | `CartaoSaldo.tsx` |
| Arquivo de hook | camelCase começando com `use` | `useResumo.ts` |
| Arquivo de `packages/domain` e `packages/fixtures` | kebab-case pelo assunto | `comprometido.ts`, `faixas-envelope.ts` |
| Arquivo de teste Vitest | mesmo nome com `.test.ts` ou `.test.tsx`, ao lado do arquivo testado | `comprometido.test.ts` |
| Classe | PascalCase, termo do domínio mais sufixo técnico | `EnvelopeService` |
| Tipo e interface | PascalCase, sem prefixo `I` | `ResumoResposta` |
| Função e variável | camelCase, função começa com verbo em português | `calcularComprometido`, `formatarReais` |
| Constante | UPPER_SNAKE_CASE | `FAIXAS_ENVELOPE` |
| Valor de enum | UPPER_SNAKE_CASE, igual ao do banco | `NORTE_PLUS`, `SEGUNDO_TITULAR` |
| Rota | minúsculas, kebab-case, recurso no plural, sob `/api/v1` | `/api/v1/admin/regras-categorizacao` |
| Parâmetro de rota e de consulta | camelCase | `/espaco/membros/{usuarioId}`, `?pagina=2` |
| Campo JSON | camelCase | `faturaAbertaCentavos` |
| Campo JSON de dinheiro | termina em `Centavos` e é inteiro | `limiteCentavos: 80000` |
| Tabela e coluna do banco | snake_case, como no DBML | `regra_categorizacao.padrao_descricao` |
| Model e campo do Prisma | PascalCase e camelCase, ligados ao banco por `@@map` e `@map` | `RegraCategorizacao.padraoDescricao` |

Datas no JSON: campo de data é texto `AAAA-MM-DD`; campo de data e hora é ISO 8601 em UTC (`2026-12-15T15:04:05.000Z`); mês é `AAAA-MM`.

## Estrutura de pastas

Raiz do monorepo:

```text
.ai/                    contexto para agentes
.github/workflows/      workflow de lint, testes e publicação
apps/api/
apps/web/
packages/domain/
packages/fixtures/
docker-compose.yml      só o serviço db
package.json            workspaces e scripts da raiz
```

`apps/api` (NestJS). Cada módulo tem controller, service e repository próprios:

```text
apps/api/
  prisma/
    schema.prisma
    migrations/
    seed.ts
  src/
    main.ts
    app.module.ts
    comum/              filtro de erro, guards, decorators, pipe de validação
    prisma/             PrismaService
    auth/
    conexoes/
    contas/
    transacoes/
    comprometido/
    resumo/
    envelopes/
    alertas/
    espaco/
    privacidade/
    admin/
    fonte-dados/        lê packages/fixtures e resolve as datas relativas
    agendador/          dispara a sincronização e o recálculo de alertas
```

Dentro de um módulo:

```text
conexoes/
  conexoes.module.ts
  conexao.controller.ts
  conexao.service.ts
  conexao.service.spec.ts
  conexao.repository.ts
  dto/
    criar-conexao.dto.ts
    renovar-conexao.dto.ts
```

`apps/web` (React):

```text
apps/web/
  public/               mockServiceWorker.js
  src/
    main.tsx
    App.tsx
    rotas.tsx
    api/                cliente HTTP e hooks do TanStack Query, um arquivo por recurso
    paginas/            uma pasta por tela: painel, extrato, comprometido, envelopes,
                        alertas, conexoes, privacidade, espaco, admin, login
    componentes/        componentes usados por mais de uma tela
    mocks/              handlers do MSW e o estado em memória do modo demonstração
    estilos/            index.css com os tokens
```

`packages/domain` (funções puras e contratos, sem dependência de Nest, React ou Prisma):

```text
packages/domain/
  src/
    index.ts
    datas.ts            hoje em America/Sao_Paulo, somar dias e meses, janela
    dinheiro.ts         formatarReais e conversões de centavos
    comprometido.ts
    livre-para-gastar.ts
    envelopes.ts        consumo, percentual e faixas
    alertas.ts          quais alertas existem para um estado, chaves e textos
    categorizacao.ts
    planos.ts           limite de plano
    contratos/          tipos de requisição e resposta de todas as rotas
```

`packages/fixtures` (carga fictícia):

```text
packages/fixtures/
  src/
    index.ts
    catalogo.ts         instituições, categorias e regras de categorização
    usuarios.ts         usuários, espaços e envelopes
    instituicoes/       um arquivo JSON por instituição, com a carga padrão e os
                        cenários por espaço
    resolver-datas.ts   converte diasAPartirDeHoje e diaDoMesCorrente em datas
```

## Camadas da API

- O controller valida a entrada com o DTO, lê o usuário do token e chama o service. Ele não acessa o Prisma.
- O service aplica as regras de negócio chamando as funções de `packages/domain`. Ele não conhece `Request`, `Response` nem SQL.
- O repository é o único lugar que usa o `PrismaService`. Todo método que lê ou grava dado financeiro recebe `espacoId` como primeiro parâmetro e o usa no filtro.
- O repository converte dinheiro: lê `decimal(14,2)` e devolve centavos inteiros, e faz o caminho inverso ao gravar. Service, controller e domínio só veem centavos.
- O agendador e o seed chamam os mesmos services que os controllers. Nenhum dos dois tem regra própria.
- As remoções em cascata ficam no service, dentro de `prisma.$transaction`. O schema não usa `onDelete: Cascade`.
- Uma regra de cálculo que já existe em `packages/domain` nunca é reescrita na API, nos handlers do MSW ou em um componente.

## Contrato da API

Prefixo `/api/v1`. Todas as rotas exigem `Authorization: Bearer <token>`, menos `POST /auth/cadastro`, `POST /auth/login` e `POST /convites/{token}/aceitar` de quem ainda não tem conta.

### Códigos de sucesso

| Caso | Status |
|---|---|
| `GET` e `PATCH` | 200 |
| `POST` que cria recurso (cadastro, conexão, envelope, convite, itens de `/admin`) | 201 |
| `POST` de ação (login, sincronizar, renovar, aceitar convite) | 200 |
| `DELETE` | 204, sem corpo |

### Erro

Todo erro tem o corpo `{ codigo, mensagem, detalhes }`. `detalhes` é uma lista de `{ campo, mensagem }`, preenchida só em `ENTRADA_INVALIDA` e vazia (`[]`) nos outros códigos.

| Código | Status | Quando |
|---|---|---|
| `ENTRADA_INVALIDA` | 400 | DTO inválido ou parâmetro de consulta inválido |
| `NAO_AUTENTICADO` | 401 | Sem token, token inválido ou vencido, usuário bloqueado, usuário fora do espaço do token |
| `SEM_PERMISSAO` | 403 | Papel sem direito à ação |
| `LIMITE_PLANO` | 403 | Ação barrada pelo plano Free |
| `NAO_ENCONTRADO` | 404 | Recurso inexistente ou de outro espaço |
| `CONFLITO` | 409 | Estado atual impede a ação |
| `ERRO_INTERNO` | 500 | Erro não previsto. Mensagem genérica, sem detalhes internos |

Um filtro global de exceção monta esse corpo. Os services lançam exceções com o código; nenhum controller monta resposta de erro à mão.

### Paginação

Parâmetros `pagina`, que começa em 1, e `tamanho`, com padrão 20 e máximo 100. A resposta paginada é `{ itens, pagina, tamanho, total }`. `tamanho` acima de 100 ou `pagina` menor que 1 respondem 400.

São paginadas as listas de transações (`GET /transacoes`), alertas (`GET /alertas`), auditoria (`GET /privacidade/auditoria`) e usuários do administrador (`GET /admin/usuarios`). Todas as outras listas devolvem um array simples.

### Validação de entrada

- Todo corpo de rota de escrita tem um DTO com decorators do `class-validator`.
- O `ValidationPipe` global usa `whitelist`, `forbidNonWhitelisted` e `transform`. Campo desconhecido responde 400.
- Dinheiro é inteiro positivo em centavos. `mes` segue `AAAA-MM`. `prazoMeses` é 3, 6 ou 12. `escopos` é uma lista não vazia de `CONTAS`, `CARTOES` e `INVESTIMENTOS`. `senha` tem no mínimo 8 caracteres. `email` é um e-mail válido.
- No modo demonstração os handlers validam os campos obrigatórios e as regras de negócio. Eles não repetem a validação completa dos DTOs.

### Corpos das rotas de escrita

| Rota | Corpo |
|---|---|
| `POST /auth/cadastro` | `{ nome, email, senha }` |
| `POST /auth/login` | `{ email, senha }` |
| `POST /conexoes` | `{ instituicaoId, escopos, prazoMeses }` |
| `POST /conexoes/{id}/renovar` | `{ prazoMeses }` |
| `PATCH /transacoes/{id}` | `{ categoriaId }` |
| `POST /envelopes` | `{ categoriaId, mes, limiteCentavos }` |
| `PATCH /envelopes/{id}` | `{ limiteCentavos }` |
| `PATCH /alertas/{id}` | `{ lido }` |
| `POST /espaco/convites` | `{ email }` |
| `POST /convites/{token}/aceitar` | `{ nome, senha }` para quem não tem conta, ou corpo vazio com o token de acesso de quem já tem |
| `PATCH /admin/usuarios/{id}` | `{ status, plano }`, com ao menos um dos dois. O plano se aplica ao espaço do usuário |
| Demais rotas `/admin` | Os campos da entidade correspondente |

`POST /conexoes/{id}/sincronizar`, `DELETE /conexoes/{id}`, `DELETE /envelopes/{id}`, `DELETE /espaco/membros/{usuarioId}` e `DELETE /me` não têm corpo.

### Respostas

```text
GET /resumo
{ saldoConsolidadoCentavos,
  porInstituicao: [{ instituicaoId, nome, saldoCentavos }],
  porTipo: [{ tipo, saldoCentavos }],
  cartoes: [{ contaId, apelido, faturaAbertaCentavos, limiteCentavos }],
  comprometido30Centavos, livreParaGastarCentavos, conexoesDesatualizadas }

GET /comprometido
{ dias, totalCentavos, faturas, parcelas, recorrencias }
cada item de faturas, parcelas e recorrencias: { descricao, data, valorCentavos, contaId }

GET /envelopes
[{ id, categoriaId, categoria, mes, limiteCentavos, consumoCentavos, percentual }]
```

- `GET /comprometido` aceita `dias` de 1 a 90, com padrão 30. `GET /envelopes` aceita `mes` no formato `AAAA-MM`, com padrão no mês corrente.
- `conexoesDesatualizadas` é um inteiro: a quantidade de conexões `EXPIRADA` do espaço.
- `percentual` é inteiro, truncado para baixo. 69,99% vira 69.
- As outras respostas trazem os campos da entidade em camelCase.
- Toda resposta traz, além dos ids, os nomes de exibição: nome da categoria, apelido da conta e nome da instituição.
- `senha_hash` nunca aparece em resposta.
- Todos os tipos de requisição e resposta ficam em `packages/domain/src/contratos`. A API e o frontend importam de lá e não declaram cópias.

### Ordenação

| Lista | Ordem |
|---|---|
| Transações | `data` decrescente e depois `id` |
| Alertas | `criadoEm`, mais recente primeiro |
| Auditoria | `criadoEm`, mais recente primeiro |
| Conexões | `consentidoEm`, mais recente primeiro |
| Contas | `apelido` |
| Envelopes | nome da categoria |
| Regras de categorização | `ordem` |
| Instituições, categorias e usuários | `nome` |

### Autenticação

- JWT com validade de 8 horas e payload `{ sub, espacoId, papelEspaco, papelSistema }`.
- O papel no espaço usado para autorizar é o que o guard lê do banco a cada requisição. O `papelEspaco` do token é só informativo, e nenhuma checagem de permissão o usa.
- O frontend chama a API direto, e a API libera CORS para a origem do frontend local.
- O frontend guarda o token em `sessionStorage` e o envia em toda chamada. Ao receber 401 ele apaga o token e volta para o login.
- No modo demonstração o token é o texto `demo.<usuarioId>`, sem assinatura, e a tela de login mostra um botão "Entrar como" para cada usuário da carga.
- Swagger em `/api/docs`, ligado só quando `NODE_ENV` não é `production`.

## Frontend

- Estado de servidor fica no TanStack Query. Não há biblioteca de estado global; estado de tela fica em `useState`.
- Toda chamada HTTP passa por `src/api`. Componentes não chamam `fetch`.
- Uma escrita invalida as consultas afetadas. Conectar, sincronizar, renovar, revogar, reclassificar e alterar envelope invalidam resumo, comprometido, envelopes e alertas.
- O frontend não calcula comprometido, livre para gastar, consumo nem faixas. Ele mostra o que a API ou os handlers devolvem.
- Dinheiro na tela sai de `formatarReais`, de `packages/domain`.
- Estilo só com classes do Tailwind. Não há CSS-in-JS nem arquivo CSS por componente.
- No modo demonstração o roteador é por hash, o `base` do Vite é relativo e a tela tem o botão "Reiniciar demonstração", que restaura a carga inicial. Cadastro, convite e exclusão de conta funcionam nesse modo, em memória.

## Formatação e lint

- Prettier com largura de linha 100. ESLint com `typescript-eslint` e `eslint-plugin-react-hooks`.
- `npm run lint` não pode ter erro nem aviso. O workflow falha se houver.
- TypeScript em modo `strict`. `any` não é usado; quando o tipo é desconhecido usa-se `unknown` e um estreitamento.
- Sem biblioteca de datas. Toda conta de data passa por `packages/domain/src/datas.ts`, e nenhum outro arquivo chama `new Date()` para decidir que dia é hoje.

## Testes

| Workspace | Ferramenta | O que precisa de teste |
|---|---|---|
| `packages/domain` | Vitest | Toda função exportada. Cada exemplo numérico de `business-rules.md` vira um caso: R7, R8, R9, R10, R11, R14, taxa de categorização, formatação de dinheiro e de mês. As funções de data têm casos de fim de mês, de fevereiro e de virada de ano |
| `packages/fixtures` | Vitest | Os valores esperados de cada cenário da carga, calculados com as funções do domínio: saldo consolidado, comprometido, livre para gastar, consumo e percentual dos envelopes, e a lista de alertas. Cada cenário roda com hoje em todos os dias de 2027 e de 2028, que é bissexto, e os valores têm de ser os mesmos em todos eles. A carga padrão de cada instituição é conferida no formato. Também: `idExterno` único por conta, e saldo de cada conta `CARTAO` igual ao valor da fatura `ABERTA` |
| `apps/api` | Jest com `ts-jest` | Todo service com regra: limite de plano (R2), convite e aceite (R3), permissão de revogar e renovar (R4), cascata da revogação (R5), exclusão de conta (R15), remoção de membro, idempotência da sincronização, passagem para `EXPIRADA` e os 409 de sincronizar e de renovar. O guard: usuário bloqueado e usuário fora do espaço respondem 401. O isolamento (R1): recurso de outro espaço responde 404. Os repositories são substituídos por dublês |
| `apps/web` | Vitest com Testing Library e jsdom | As telas de login, painel, comprometido, alertas e conexão, na ordem de prioridade do protótipo. Cada teste cobre o estado carregado e um estado de erro. Livre para gastar negativo aparece com sinal e com a cor de texto de saída |

Regras gerais:

- Um teste falha por um motivo só e o nome diz qual regra ele confere.
- Testes não dependem do dia em que rodam: toda função que usa "hoje" recebe a data como parâmetro.
- Testes do domínio e da carga não acessam rede nem banco.
- Correção de bug entra com um teste que falhava antes da correção.

## Tokens visuais

| Token | Valor | Uso |
|---|---|---|
| Marca | `#2F5BEA` (azul) | Ações principais, links, item ativo |
| Entrada | `#12B886` (verde) | Entradas e estados positivos, em fundo, ícone, barra e gráfico |
| Entrada, texto | `#087F5B` | Texto de entrada sobre fundo claro |
| Atenção | `#F0A202` (âmbar) | Avisos, faixas de 70% e 90% |
| Saída | `#E5484D` (vermelho) | Saídas e faixa de 100%, em fundo, ícone, barra e gráfico |
| Saída, texto | `#C92A2A` | Texto de saída e de valor negativo sobre fundo claro |
| Investimento | `#7C4DFF` (violeta) | Contas e gráficos de investimento |
| Fundo | `#F8FAFC` | Fundo da página |
| Cartão | `#FFFFFF`, raio de 12 px | Superfície de conteúdo |
| Neutros | Escala `slate` do Tailwind | Texto, bordas, divisores |

- Os tokens são declarados uma vez, no `@theme` do Tailwind em `src/estilos/index.css`. Componentes usam o nome do token e não repetem o valor hexadecimal.
- Espaçamentos pela escala padrão do Tailwind. Sem valores arbitrários como `p-[13px]`.
- Tipografia pela escala padrão do Tailwind: valores em destaque em `text-3xl font-semibold`, títulos em `text-xl font-semibold`, corpo em `text-sm` ou `text-base`.
- Fonte Inter, do pacote `@fontsource-variable/inter`, servida junto com o site. Nenhuma fonte, script ou imagem vem de serviço externo.
- Sem tema escuro.
- Gráficos em Recharts, com as cores dos tokens.

## Acessibilidade

- Contraste mínimo de 4,5:1 para texto (WCAG AA).
- Os tokens verde `#12B886` e vermelho `#E5484D` não atingem esse contraste como texto sobre fundo claro. Texto de entrada usa `#087F5B` e texto de saída usa `#C92A2A`. O livre para gastar negativo aparece em `#C92A2A`.
- O âmbar não é usado como cor de texto sobre fundo claro. Ele serve para ícones, bordas e preenchimentos.
- A cor nunca é o único sinal de um estado. Valor negativo tem o sinal de menos, entrada e saída têm ícone ou rótulo, faixa de envelope tem o percentual escrito, alerta não lido tem um marcador além da cor.
- Largura mínima de tela de 360 px, sem rolagem horizontal da página.
- Todo campo de formulário tem um `label` ligado a ele. Botão só com ícone tem `aria-label`.
- Tudo que se faz com o mouse se faz com o teclado, e o foco é visível.
- Todo gráfico tem ao lado os mesmos números em texto ou tabela.

## Pontos em aberto

Nenhum neste arquivo. Os que restam estão em `business-rules.md` e não travam a implementação.
