# Arquitetura do Norte

O Norte é um aplicativo web de organização financeira pessoal. O MVP tem dois usos: rodar localmente com dados fictícios e ser publicado como protótipo estático, com link aberto para uma banca. Não há integração real com Open Finance.

O documento de arquitetura da Aula 1 é a fonte para funcionalidades (F1 a F10), entidades, rotas e fluxos. Ele está em `docs/arquitetura/arquitetura.md`, com o modelo de dados em `docs/arquitetura/norte.dbml`. Este arquivo registra as decisões tomadas sobre ele. Onde os dois divergem, vale este arquivo. Nenhum agente cria funcionalidade, entidade ou rota que não esteja na arquitetura da Aula 1 nem na lista de acréscimos no fim deste arquivo.

A ordem de prioridade do protótipo é: conectar instituição, visão consolidada, comprometido nos próximos 30 dias e alertas. Depois vêm envelopes e central de privacidade. Administração é a última.

## Camadas e modos de execução

```mermaid
flowchart TB
    subgraph WEB["apps/web (React, Vite)"]
        TELAS["Telas e componentes"]
        CLIENTE["src/api: cliente HTTP e TanStack Query"]
        TELAS --> CLIENTE
    end

    subgraph DEMO["Modo demonstração: tudo no navegador"]
        MSW["Handlers do MSW<br/>estado na memória da aba"]
    end

    subgraph API["apps/api (NestJS): modo completo"]
        CTRL["Controllers /api/v1<br/>guard JWT, papel e validação"]
        SVC["Services"]
        REPO["Repositories (Prisma)<br/>filtro por espaço"]
        JOB["Agendador<br/>0h, 6h, 12h e 18h"]
        FONTE["Fonte de dados"]
        CTRL --> SVC
        JOB --> SVC
        SVC --> REPO
        SVC --> FONTE
    end

    DOMINIO["packages/domain<br/>regras de cálculo, datas, contratos"]
    CARGA["packages/fixtures<br/>carga fictícia"]
    PG[("PostgreSQL 17")]

    CLIENTE -- "modo completo: HTTP + JSON" --> CTRL
    CLIENTE -- "modo demonstração: interceptado" --> MSW
    REPO --> PG
    SVC --> DOMINIO
    MSW --> DOMINIO
    FONTE --> CARGA
    MSW --> CARGA
    TELAS --> DOMINIO
```

| Camada | Faz | Não faz |
|---|---|---|
| Telas | Navegação, formulários, gráficos, formatação de dinheiro com o domínio | Cálculo de comprometido, livre, consumo ou faixa |
| Cliente HTTP | Chamadas, token, cache do TanStack Query | Regra de negócio |
| Handlers do MSW | Respondem as mesmas rotas com a carga e as funções do domínio | Regra própria ou validação completa de DTO |
| Controllers | Validação de entrada, autenticação, checagem de papel | Acesso ao Prisma |
| Services | Regras de negócio, orquestração, transações, cascatas | HTTP ou SQL |
| Repositories | Leitura e gravação filtradas por espaço, conversão de decimal para centavos | Regra de negócio |
| Agendador | Dispara sincronização e recálculo de alertas | Lógica própria: chama os services |
| Fonte de dados | Entrega contas, faturas, recorrências e transações de uma instituição a partir da carga | Persistência |
| `packages/domain` | Funções puras de cálculo, datas, formatação e tipos de contrato | Acesso a banco, rede ou relógio implícito |
| `packages/fixtures` | Carga fictícia e resolução das datas relativas | Regra de negócio |

## ADRs

### ADR-01. Monólito em camadas

Status: aceito.

Decisão: o backend é uma única aplicação NestJS, com as camadas controller, service e repository. O agendador roda no mesmo processo.

Contexto: o MVP roda em uma máquina, com dados fictícios e sem carga real. Dividir em serviços traria custo de operação sem ganho para a demonstração.

Consequência para a IA: todo código de servidor fica em `apps/api`. Controller não chama Prisma, service não conhece HTTP, repository não tem regra. Não crie outro serviço, fila ou worker.

### ADR-02. Monorepo com npm workspaces

Status: aceito.

Decisão: um repositório com quatro workspaces: `apps/api`, `apps/web`, `packages/domain` e `packages/fixtures`.

Contexto: a API e o modo demonstração precisam das mesmas regras e da mesma carga. Workspaces permitem importar os dois pacotes sem publicar nada.

Consequência para a IA: código usado pela API e pelo web vai para `packages/domain` ou `packages/fixtures`. `apps/api` nunca importa de `apps/web`, e o contrário também vale. Instale dependência com `npm install <pacote> -w <workspace>`, e só se ela estiver em `tech-stack.md`.

### ADR-03. Domínio compartilhado

Status: aceito.

Decisão: comprometido, livre para gastar, consumo de envelope, faixas de alerta, categorização e limite de plano são funções puras em `packages/domain`. A API e os handlers do MSW chamam essas funções. A formatação de dinheiro e de mês e os textos dos alertas também ficam lá, porque os dois lados gravam esses textos. Os tipos de requisição e resposta ficam em `packages/domain/src/contratos`.

Contexto: os dois modos precisam mostrar os mesmos números e os mesmos alertas. Duas implementações da mesma fórmula divergem com o tempo.

Consequência para a IA: nenhuma regra é escrita duas vezes. Antes de escrever uma conta em um service, em um handler ou em um componente, procure a função no domínio e, se ela não existir, crie-a lá com teste. Função do domínio recebe tudo por parâmetro, inclusive a data de hoje, e não acessa banco, rede nem relógio.

### ADR-04. Fonte de dados fictícia

Status: aceito.

Decisão: todo dado financeiro vem de uma carga versionada em `packages/fixtures`. Na API, o módulo `fonte-dados` é o único que lê a carga. Cada instituição do catálogo tem uma carga padrão de contas, transações e faturas, usada por qualquer espaço que se conecte a ela sem ter cenário próprio; o cenário de uma persona substitui a carga padrão daquela instituição para aquele espaço. `conta.saldo` é fixo, vindo da carga, e a sincronização não o recalcula. As recorrências vêm prontas da carga; a sincronização não detecta novas.

Contexto: o MVP não integra com Open Finance. Isolar a carga atrás de um módulo mantém os services iguais ao que seriam com um provedor real.

Consequência para a IA: não chame API externa e não gere dado aleatório em tempo de execução. Services pedem dados à fonte e não leem arquivos da carga. Não use nome de instituição real nem dado pessoal real na carga.

### ADR-05. Modo demonstração com MSW

Status: aceito.

Decisão: o frontend tem dois modos. No completo ele chama a API local. No de demonstração o MSW intercepta as chamadas no navegador e responde com a mesma carga, o que permite publicar o protótipo como site estático no GitHub Pages. Nesse modo o Vite usa `base` relativo e o roteamento é por hash.

Regras do modo demonstração:

- O estado vive só na memória da aba. Recarregar a página restaura a carga inicial, e existe um botão "Reiniciar demonstração".
- Os handlers recalculam os alertas na carga inicial e depois de cada escrita que muda dado financeiro: conectar, sincronizar, renovar, revogar, reclassificar, criar ou alterar envelope.
- Os handlers validam campos obrigatórios e regras de negócio. Não repetem a validação completa dos DTOs.
- A tela de login mostra um botão "Entrar como" para cada usuário da carga. O token é o valor fixo `demo.<usuarioId>`, sem assinatura.
- Cadastro, convite e exclusão de conta funcionam em memória.
- Não há agendador. Os handlers gravam `EXPIRADA` em toda sincronização e em toda leitura da lista de conexões, como a API.

Contexto: a banca precisa abrir um link e ver o produto funcionando, sem servidor nem banco.

Consequência para a IA: telas e hooks não sabem em que modo estão. A diferença fica em três lugares: a inicialização do MSW, o tipo de roteador e a tela de login. Toda rota nova da API ganha o handler correspondente na mesma entrega, e os dois devolvem o mesmo contrato.

### ADR-06. Isolamento por espaço

Status: aceito.

Decisão: todo dado financeiro pertence a um espaço. Cada usuário participa de um único espaço. Todo método de repository que toca dado financeiro recebe `espacoId` e filtra por ele. Recurso de outro espaço responde 404. O administrador não participa de espaço e recebe 403 em toda rota financeira. Para ele, `GET /me` devolve o usuário com espaço nulo e `DELETE /me` responde 403.

Contexto: o espaço compartilhado (F9) exige que dois usuários vejam os mesmos dados, e a R1 exige que ninguém veja os de outro espaço.

Consequência para a IA: o `espacoId` vem sempre do token, nunca do corpo, da rota ou da consulta. Não escreva consulta de dado financeiro sem o filtro. Entidades sem `espaco_id` próprio (conta, transação, fatura) são filtradas pela conexão a que pertencem.

### ADR-07. Autenticação com JWT único

Status: aceito.

Decisão: um JWT com validade de 8 horas e payload `sub`, `espacoId`, `papelEspaco` e `papelSistema`. Senha com Argon2id e no mínimo 8 caracteres. O frontend guarda o token em `sessionStorage`. A cada requisição o guard confere no banco se o usuário está `ATIVO` e ainda é membro do espaço do token; usuário bloqueado ou removido recebe 401. O token do administrador tem `espacoId` e `papelEspaco` nulos, e o guard confere só o status dele. Depois de aceitar um convite a API emite um token novo. O papel no espaço usado para autorizar é o que o guard lê do banco a cada requisição; o `papelEspaco` do token é só informativo. O frontend chama a API direto, com CORS liberado para a origem do frontend local.

Contexto: MFA, refresh token e biometria ficam para produção. A conferência no banco compensa a falta de revogação de token: bloquear um usuário ou removê-lo do espaço tem efeito na requisição seguinte.

Consequência para a IA: não implemente refresh token, cookie de sessão nem Passport. Toda rota nova passa pelo guard, menos cadastro, login e aceite de convite. Toda operação que muda o espaço do usuário devolve um token novo ou obriga novo login. Não decida permissão pelo `papelEspaco` do token.

### ADR-08. Agendador no próprio processo

Status: aceito.

Decisão: `@nestjs/schedule` roda às 0h, 6h, 12h e 18h de `America/Sao_Paulo`. Em cada execução ele marca as conexões vencidas como `EXPIRADA`, sincroniza as `ATIVA` e recalcula os alertas, chamando os mesmos services que os controllers. A sincronização do agendador não grava auditoria. A passagem para `EXPIRADA` também acontece em toda sincronização e em toda leitura da lista de conexões, pelo mesmo método do service.

Contexto: quatro execuções por dia não justificam fila nem processo separado.

Consequência para a IA: o agendador só dispara services. O recálculo de alertas é um método de um único service, chamado pelo agendador, pelo seed e depois de cada escrita que muda dado financeiro. Não crie um segundo caminho para gerar alertas.

### ADR-09. Dinheiro em centavos inteiros

Status: aceito.

Decisão: valores monetários trafegam como centavos inteiros no JSON e no domínio, em campos terminados em `Centavos`. No banco ficam em `decimal(14,2)`. `transacao.valor` é sempre positivo, e o sentido vem de `tipo`.

Contexto: ponto flutuante erra somas de dinheiro, e as faixas de envelope dependem de comparações exatas.

Consequência para a IA: não some nem compare dinheiro como número com casas decimais. A conversão entre decimal e centavos acontece só no repository. A formatação para a tela sai de `formatarReais`. Nunca grave valor negativo em `transacao.valor`.

### ADR-10. Datas relativas e sem biblioteca de datas

Status: aceito.

Decisão: as datas da carga são relativas ao dia da execução, pelos campos `diasAPartirDeHoje` e `diaDoMesCorrente`. As contas de data ficam em `packages/domain/src/datas.ts`, sem biblioteca, e "hoje" é a data corrente em `America/Sao_Paulo`. As datas da carga de uma conexão são resolvidas com referência no dia em que a conexão foi criada, e as sincronizações seguintes usam a mesma referência.

Contexto: o protótipo precisa ter faturas, parcelas e recorrências dentro da janela de 30 dias em qualquer dia em que for aberto. Com datas fixas a carga ficaria vazia depois de um mês.

Consequência para a IA: não escreva data absoluta na carga. Não chame `new Date()` fora de `datas.ts` para decidir que dia é hoje, e não instale biblioteca de datas. No modo completo os dados envelhecem depois do seed, e o README manda rodar `npm run db:reset` antes de uma demonstração. No modo demonstração a carga é resolvida a cada carregamento da página.

### ADR-11. Chave de idempotência do alerta

Status: aceito.

Decisão: `alerta.chave` é única junto com `espaco_id`. Os alertas são criados por upsert nessa chave. O upsert atualiza a mensagem a cada recálculo e nunca altera `lido`. Um alerta permanece depois que a condição deixa de valer, e é apagado junto com a fatura ou o envelope de origem.

| Tipo | Chave | Exemplo |
|---|---|---|
| `ENVELOPE` | `ENVELOPE:<envelopeId>:<AAAA-MM>:<faixa>` | `ENVELOPE:<envelopeId>:2026-12:90` |
| `FATURA` | `FATURA:<faturaId>` | `FATURA:<faturaId>` |
| `VENCIMENTO` | `VENCIMENTO:<faturaId>` | `VENCIMENTO:<faturaId>` |

Contexto: o recálculo roda várias vezes ao dia e depois de cada escrita. Sem a chave, cada execução duplicaria alertas ou apagaria o estado de leitura.

Consequência para a IA: nunca crie alerta com `create`. Use o upsert por `(espaco_id, chave)` e monte a chave com a função do domínio. O recálculo pode rodar quantas vezes for sem mudar a quantidade de alertas. O recálculo nunca apaga alerta; quem apaga é o service que remove a fatura ou o envelope, na mesma transação.

### ADR-12. Sincronização idempotente

Status: aceito.

Decisão: cada transação da carga tem um `idExterno`, único dentro da conta, gravado em `transacao.id_externo`. A sincronização faz upsert por `(conta_id, id_externo)`. Uma sincronização posterior importa as transações da carga com data até hoje que ainda não existem e atualiza `ultima_sinc_em`.

Contexto: a sincronização roda quatro vezes ao dia e sob demanda. Ela não pode duplicar transações nem desfazer uma reclassificação manual.

Consequência para a IA: não insira transação sem `id_externo`. Uma transação com `categoria_manual` verdadeiro mantém a categoria quando a sincronização passa por ela.

### ADR-13. Cascatas no service

Status: aceito.

Decisão: revogação, exclusão de conta e remoção de membro apagam os dados dependentes no service, dentro de uma transação do Prisma. O schema não usa `ON DELETE CASCADE`.

Contexto: as cascatas têm regra. A revogação mantém o registro da conexão. A exclusão de conta com outro membro apaga por inteiro as conexões de quem saiu, e a de único membro apaga o espaço com a auditoria. Cada caso grava uma auditoria diferente. Deixar isso no banco esconderia a regra.

Consequência para a IA: a ordem das remoções fica explícita no código e coberta por teste. Não adicione `onDelete: Cascade` ao `schema.prisma`.

### ADR-14. Ambiente local e publicação

Status: aceito.

Decisão: o Docker Compose tem um único serviço, `db`. A API e o frontend rodam com npm, nas portas 3000 e 5173; o banco na 5432. O Swagger fica em `/api/docs` e liga só quando `NODE_ENV` não é `production`. Um workflow do GitHub Actions roda lint e testes em push e em pull request, e publica o build do modo demonstração no GitHub Pages em push para `main`. O site não depende de serviço externo em tempo de execução, e a fonte Inter é servida junto com ele.

Contexto: o trabalho da disciplina roda localmente, e a banca vê só o modo demonstração.

Consequência para a IA: não adicione serviço ao Compose nem dependência de CDN. O modo completo não é publicado.

## Acréscimos ao modelo de dados da Aula 1

O modelo base é o `norte.dbml` da Aula 1. Os únicos acréscimos permitidos são estes:

| Tabela | Mudança | Para quê |
|---|---|---|
| `alerta` | Coluna `chave`, texto, única junto com `espaco_id` | Upsert idempotente dos alertas (ADR-11) |
| `regra_categorizacao` | Coluna `ordem`, inteira | Prioridade quando duas regras casam |
| `transacao` | Coluna `compra_id`, uuid opcional, igual em todas as parcelas de uma compra | Projeção das parcelas futuras |
| `transacao` | Coluna `id_externo`, texto, única junto com `conta_id` | Sincronização idempotente (ADR-12) |
| `registro_auditoria` | Coluna `espaco_id`, opcional | Trilha de auditoria por espaço |
| `registro_auditoria` | `usuario_id` passa a ser opcional e fica nulo quando o usuário é excluído | Manter a trilha depois da exclusão de conta |

Acréscimos às regras e às rotas:

| Item | Descrição |
|---|---|
| R14 | Alerta de vencimento: um alerta `VENCIMENTO` por fatura `FECHADA` que vence em até 3 dias |
| R15 | Exclusão de conta. Único membro: saem o espaço, os dados e a auditoria. Com outro membro: as conexões de quem saiu são apagadas por inteiro, com os dados delas |
| `POST /conexoes/{id}/renovar` | Define novo prazo e volta o status para `ATIVA`. Só quem deu o consentimento pode renovar |

Diferenças em relação ao texto da Aula 1, sem mudança de modelo:

- No comprometido entram faturas `ABERTA` e `FECHADA`, e não só as abertas.
- As recorrências não são detectadas na sincronização. Elas vêm da carga.
- O Docker Compose sobe só o banco, e não a aplicação.
- `conexao.escopos` guarda a lista separada por vírgula, na ordem `CONTAS,CARTOES,INVESTIMENTOS`.
- Em conta `CARTAO`, `conta.saldo` guarda o valor da fatura aberta.
- A revogação apaga também as recorrências ligadas às contas da conexão.
- A recorrência conta uma vez por ocorrência dentro da janela, e pode contar duas.
- `conexao.usuario_id` continua obrigatório. Isso é possível porque a exclusão de conta apaga as conexões de quem saiu.

As fórmulas e os critérios de cada regra estão em `business-rules.md`.

## Pontos em aberto

Nenhum trava a implementação.

1. Não há regra para uma fatura mudar de `ABERTA` para `FECHADA` ou `PAGA` com o passar dos dias, e só as transações têm identificador estável na carga. Contas, faturas e recorrências entram quando a conexão é criada, e as sincronizações seguintes importam só transações. Por isso os dados envelhecem no modo completo e o README manda rodar `npm run db:reset`.
2. Os demais pontos estão em `business-rules.md`.
