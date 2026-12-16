# Prompt de geração de contexto

Use este prompt em modo agente, na raiz do repositório, com o documento de arquitetura da Aula 1 anexado ou colado logo abaixo dele.

Documento de arquitetura: https://github.com/Dankann/ai-driven-dev/blob/main/Aula_1/10_Pratica_Arquitetura.md

```text
# Papel
Aja como o arquiteto de software responsável pelo Norte, um aplicativo web de
organização financeira pessoal. Você escreve a documentação de contexto que
outros agentes de código vão ler antes de implementar qualquer coisa.

# Contexto
- O documento de arquitetura anexado é a fonte de verdade para funcionalidades
  (F1 a F10), permissões, entidades, regras de negócio (R1 a R13), rotas da API
  e fluxos. Não invente funcionalidade, entidade ou rota que não esteja nele
  nem na seção "Acréscimos à arquitetura" deste prompt.
- O MVP tem dois usos: rodar localmente com dados fictícios (trabalho da
  disciplina AI-Driven Development) e ser publicado como protótipo com link
  aberto para uma banca (trabalho Startup One).
- Não existe integração real com Open Finance. Todo dado financeiro vem de uma
  carga fictícia versionada no repositório.
- O protótipo precisa demonstrar a proposta de valor nesta ordem de prioridade:
  conectar instituição, visão consolidada, comprometido nos próximos 30 dias,
  alertas. Envelopes e central de privacidade vêm depois. Administração é a
  última.

# Decisões já tomadas (não reabra)

## Estrutura e stack
- Monorepo com npm workspaces: apps/api, apps/web, packages/domain,
  packages/fixtures.
- Backend: NestJS em camadas (controller, service, repository), Prisma,
  PostgreSQL, agendador no próprio processo, JWT único, senha com Argon2id.
- Frontend: React, TypeScript, Vite, Tailwind CSS, Recharts, React Router,
  TanStack Query.
- As regras de cálculo (comprometido, livre para gastar, consumo de envelope,
  faixas de alerta, categorização, limite de plano) são funções puras em
  packages/domain, usadas pela API e pelos handlers do MSW. Nenhuma regra é
  escrita duas vezes.
- Valores monetários trafegam em centavos inteiros no JSON e no domínio. No
  banco ficam em decimal(14,2). transacao.valor é sempre positivo; o sentido
  vem de tipo.
- Versões: Node 22, TypeScript 6, React 19, Vite 8, Tailwind CSS 4, NestJS 12
  (todos os pacotes @nestjs/*), Prisma 7, MSW 3, PostgreSQL 17, Recharts 3,
  React Router 7, TanStack Query 5, Jest 30, Vitest 5, argon2 0.45,
  class-validator 0.15. A versão exata fica gravada no package-lock.json na
  primeira instalação. O TypeScript fica na linha 6 porque typescript-eslint,
  ts-jest e @nestjs/swagger ainda não aceitam a 7. Instale react-router e
  prisma com a versão maior explícita (react-router@7, prisma@7), porque a
  tag latest desses pacotes já aponta para a linha seguinte.
- Uma cópia do documento de arquitetura e do modelo de dados fica no
  repositório, em docs/arquitetura/arquitetura.md e
  docs/arquitetura/norte.dbml, e a .ai/ aponta para esses caminhos.
- Testes: Jest na API; Vitest em packages/domain e, com Testing Library, em
  apps/web. Lint e formatação: ESLint e Prettier, largura de linha 100.
- Sem biblioteca de datas. As contas de data ficam em
  packages/domain/src/datas.ts e usam o fuso America/Sao_Paulo para definir
  "hoje".
- Fonte Inter pelo pacote @fontsource-variable/inter, servida junto com o
  site. Nenhuma dependência de serviço externo em tempo de execução.
- Ambiente local: Docker Compose com um único serviço, db. A API e o frontend
  rodam com npm. Portas: API 3100, web 5173, banco 5433 no host (5432 dentro do contêiner).
- Swagger em /api/docs, ligado só quando NODE_ENV não é production.
- Um workflow do GitHub Actions roda lint e testes e publica o build do modo
  demonstração no GitHub Pages.
- Commits em inglês no padrão Conventional Commits. Branches no formato
  tipo/descricao-curta. Comentários de código e nomes de teste em português.
- Pacotes de apoio permitidos: jsdom (DOM do Vitest), ts-jest, tsx (executor
  do seed), typescript-eslint, eslint-plugin-react-hooks, concurrently (sobe
  API e web juntos no script dev), class-transformer, @vitejs/plugin-react e
  @testing-library/react. Esses e o ESLint e o Prettier entram na última
  versão estável do dia da instalação, gravada no package-lock.json.
- Também são permitidos @tailwindcss/vite (integração do Tailwind 4) e
  @fontsource-variable/inter, na última versão estável.
- A compatibilidade entre as versões é conferida na primeira instalação. Se
  um pacote de apoio não suportar uma versão decidida, o agente para e relata;
  não troca versão por conta própria.
- packages/fixtures é testado com Vitest.
- No modo completo os dados envelhecem depois do seed. O README manda rodar
  npm run db:reset antes de uma demonstração.
- Banco local: usuário norte, senha norte, banco norte. Vale só para o
  ambiente local.
- O workflow roda lint e testes em push e em pull request, e publica o modo
  demonstração no GitHub Pages em push para main.

## Dois modos de execução do frontend
- Completo: o frontend chama a API NestJS local.
- Demonstração: o MSW intercepta as chamadas no navegador e responde com a
  mesma carga fictícia, para publicação como site estático no GitHub Pages
  (base relativo no Vite e roteamento por hash nesse modo).
- No modo demonstração o estado vive só na memória da aba. Recarregar a página
  restaura a carga inicial, e existe um botão "Reiniciar demonstração".
- Os handlers recalculam os alertas na carga inicial e depois de cada escrita
  que muda dado financeiro (conectar, sincronizar, renovar, revogar,
  reclassificar, criar ou alterar envelope).
- Os handlers validam campos obrigatórios e regras de negócio. Não repetem a
  validação completa dos DTOs.
- Login no modo demonstração: a tela de login mostra um botão "Entrar como"
  para cada usuário da carga, e o token é o valor fixo demo.<usuarioId>, sem
  assinatura. No modo completo o login é por e-mail e senha, e as credenciais
  dos usuários de demonstração ficam no README.
- As datas da carga fictícia são relativas ao dia da execução
  (diasAPartirDeHoje), para que sempre existam faturas, parcelas e
  recorrências dentro da janela de 30 dias.

## Autenticação e contas
- JWT com validade de 8 horas e payload sub, espacoId, papelEspaco e
  papelSistema. O frontend guarda o token em sessionStorage.
- A cada requisição o guard confere no banco se o usuário está ATIVO e ainda é
  membro do espaço do token. Usuário bloqueado ou removido do espaço recebe
  401, e o login de um usuário bloqueado é recusado.
- Depois de aceitar um convite a API emite um token novo.
- Senha com no mínimo 8 caracteres. O cadastro cria um usuário com papel
  USUARIO e um espaço Free chamado "Espaço de <primeiro nome>".
- O administrador não participa de espaço, é criado só pela carga inicial e
  recebe 403 em toda rota financeira.

## Comprometido, livre para gastar e alertas
- A janela vai de hoje até hoje + N dias, com os dois limites inclusos.
- Faturas: entram as de status ABERTA ou FECHADA com vencimento na janela.
  PAGA não entra.
- Parcelas futuras: as parcelas de uma mesma compra compartilham
  transacao.compra_id. Só a transação de maior parcela_atual de cada compra
  projeta as restantes: a parcela k (de 1 até parcelas_total menos
  parcela_atual) vence na data dessa transação mais k meses, no mesmo dia, ou
  no último dia do mês quando o dia não existe. Entram todas as que caem na
  janela, cada uma pelo valor da transação (transacao.valor é o valor de uma
  parcela). Parcela futura ainda não é transação e não pertence a nenhuma
  fatura.
- Recorrências: entram as que têm dia_previsto dentro da janela. Quando o mês
  não tem o dia previsto, vale o último dia do mês. As recorrências vêm
  prontas da carga fictícia; a sincronização não detecta novas.
- Livre para gastar pode ser negativo, e a tela mostra o valor negativo com a
  cor de saída.
- Consumo do envelope: soma das transações SAIDA da categoria com data no mês
  do envelope, em todas as contas do espaço. Compra no cartão conta na data da
  compra. Compra parcelada conta pelo valor de cada parcela já lançada.
- Faixas do envelope: 70%, 90% e 100%. Se o consumo salta de 60% para 95%,
  criam-se os alertas de 70% e de 90%. Alterar o limite não apaga alertas já
  criados e não recria os que já existem.
- Alerta de fatura (R11): criado quando o valor de uma fatura ABERTA é maior
  que o livre para gastar calculado sem essa fatura. Um por fatura. Para uma
  fatura dentro da janela isso equivale a livre negativo, e é o esperado.
- Saldo consolidado = contas CORRENTE, POUPANCA e INVESTIMENTO. Cartão não
  entra no saldo: aparece à parte, com a fatura em formação e o limite. Em
  conta do tipo CARTAO, conta.saldo guarda o valor da fatura aberta e não é
  somado a nada.
- Na API os alertas são recalculados pelo agendador, pelo seed e depois de
  cada escrita que muda dado financeiro, pelo mesmo service. Os dois modos
  mostram os mesmos alertas.
- Textos dos alertas:
  ENVELOPE: "Você usou {faixa}% do envelope de {categoria} em {mês}."
  FATURA: "A fatura do {apelido} está em {valor}, acima do seu livre para
  gastar."
  VENCIMENTO: "A fatura do {apelido}, de {valor}, vence em {n} dia(s)."
  Quando n é 0 o final é "vence hoje". {mês} é o mês por extenso com o ano
  ("dezembro de 2026") e {valor} é o valor em reais ("R$ 1.840,00"; negativo
  como "-R$ 569,80"). A formatação de dinheiro e de mês fica em
  packages/domain, porque a API e os handlers gravam esses textos.
- O upsert do alerta atualiza a mensagem a cada recálculo e nunca altera o
  campo lido.

## Conexões e categorização
- Escopos válidos: CONTAS, CARTOES e INVESTIMENTOS. Ao menos um é obrigatório,
  e eles definem quais tipos de conta a conexão importa.
- Conexão expirada deixa de sincronizar. As contas dela continuam visíveis e
  nos totais, com um aviso de dados desatualizados. A tela avisa que o
  consentimento vai expirar a partir de 15 dias antes.
- Renovação: vale para conexão ATIVA ou EXPIRADA e define expira_em como agora
  mais prazoMeses. Conexão REVOGADA responde 409. Em espaço Free, renovar uma
  EXPIRADA com 2 conexões ativas responde 403 LIMITE_PLANO.
- Um espaço tem no máximo uma conexão ATIVA por instituição. Conectar de novo
  a mesma instituição responde 409.
- A sincronização é idempotente: cada transação da carga tem um identificador
  estável, gravado em transacao.id_externo, e a sincronização faz upsert por
  conta e id_externo. Uma sincronização posterior importa as transações da
  carga com data até hoje que ainda não existem e atualiza ultima_sinc_em.
  As datas da carga de uma conexão são resolvidas com referência no dia em
  que a conexão foi criada (no seed, o dia do seed), e as sincronizações
  seguintes usam essa mesma referência. Na carga o identificador é o campo
  idExterno, um texto livre, único dentro da conta.
- Transação parcelada sem compra_id é tratada como uma compra própria.
- conexao.escopos guarda a lista separada por vírgula, na ordem
  CONTAS,CARTOES,INVESTIMENTOS.
- A sincronização do agendador não grava auditoria. CONEXAO_SINCRONIZADA é
  gravada só na sincronização manual.
- A revogação (R5) apaga também as recorrências ligadas às contas da conexão.
  O registro da conexão permanece, para o histórico de consentimentos.
- Regra de categorização: casa quando padrao_descricao está contido na
  descrição, sem diferenciar maiúsculas nem acentos. Quando duas regras casam,
  vence a de menor ordem. Sem regra, a categoria é "Outros".
- Rebaixar um espaço de Norte+ para Free mantém as conexões e o segundo
  titular que já existem. Só novas conexões e novos convites são recusados.

## Espaço, auditoria e exportação
- O convite vale 7 dias. Quem já tem conta só pode aceitar se for o único
  membro do próprio espaço e não tiver conexão ativa; o espaço antigo é
  apagado no aceite. Fora disso a resposta é 409. Convite inexistente
  responde 404; expirado ou já aceito, 409. Cada espaço tem no máximo um
  convite PENDENTE, e criar outro responde 409, assim como convidar com o
  espaço já com dois membros.
- O membro removido do espaço recebe um espaço Free individual novo e vazio,
  chamado "Espaço de <primeiro nome>". As conexões que ele tinha consentido
  são revogadas pela R5.
- Um convite PENDENTE com expira_em no passado é gravado como EXPIRADO na
  primeira leitura ou tentativa de aceite. Não há job para isso.
- As remoções em cascata (revogação, exclusão de conta, remoção de membro)
  são feitas no service, dentro de uma transação do Prisma. O schema não usa
  ON DELETE CASCADE.
- O token do administrador tem espacoId e papelEspaco nulos, e o guard confere
  só o status dele.
- Quando o titular exclui a conta e existe segundo titular, o segundo titular
  passa a ser o titular.
- Ações de auditoria: CONEXAO_CRIADA, CONEXAO_SINCRONIZADA, CONEXAO_RENOVADA,
  CONEXAO_REVOGADA, DADOS_EXPORTADOS, CONVITE_CRIADO, CONVITE_ACEITO,
  MEMBRO_REMOVIDO, CONTA_EXCLUIDA. O detalhe não contém valores financeiros.
- Exportação: o JSON traz contas, transações, envelopes e consentimentos. O
  CSV traz as transações, uma por linha, com instituição, conta e categoria.
- Taxa de categorização automática = transações com categoria diferente de
  "Outros" e categoria_manual falso, divididas pelo total de transações.
- O agendador roda às 0h, 6h, 12h e 18h de America/Sao_Paulo.

## Contrato da API
- Paginação: parâmetros pagina (começa em 1) e tamanho (padrão 20, máximo
  100). Resposta { itens, pagina, tamanho, total }.
- Erro: { codigo, mensagem, detalhes }. Códigos: ENTRADA_INVALIDA (400),
  NAO_AUTENTICADO (401), SEM_PERMISSAO (403), LIMITE_PLANO (403),
  NAO_ENCONTRADO (404), CONFLITO (409). Recurso de outro espaço responde 404.
- Corpos das rotas de escrita:
  POST /auth/cadastro { nome, email, senha }
  POST /auth/login { email, senha }
  POST /conexoes { instituicaoId, escopos, prazoMeses }
  POST /conexoes/{id}/renovar { prazoMeses }
  PATCH /transacoes/{id} { categoriaId }
  POST /envelopes { categoriaId, mes, limiteCentavos }
  PATCH /envelopes/{id} { limiteCentavos }
  PATCH /alertas/{id} { lido }
  POST /espaco/convites { email }
  POST /convites/{token}/aceitar { nome, senha } para quem não tem conta, ou
  corpo vazio com o token de quem já tem
  PATCH /admin/usuarios/{id} { status, plano }, com ao menos um dos dois; o
  plano se aplica ao espaço do usuário.
  As demais rotas /admin recebem os campos da entidade correspondente.
- Erro não previsto: status 500, código ERRO_INTERNO, mensagem genérica e sem
  detalhes internos.
- Respostas:
  GET /resumo { saldoConsolidadoCentavos, porInstituicao: [{ instituicaoId,
  nome, saldoCentavos }], porTipo: [{ tipo, saldoCentavos }], cartoes:
  [{ contaId, apelido, faturaAbertaCentavos, limiteCentavos }],
  comprometido30Centavos, livreParaGastarCentavos, conexoesDesatualizadas }
  GET /comprometido { dias, totalCentavos, faturas, parcelas, recorrencias },
  com itens { descricao, data, valorCentavos, contaId }
  GET /envelopes [{ id, categoriaId, categoria, mes, limiteCentavos,
  consumoCentavos, percentual }]
  As outras respostas trazem os campos da entidade em camelCase. Todos os
  tipos de requisição e resposta ficam em packages/domain/src/contratos.
- conexoesDesatualizadas em GET /resumo é um inteiro: a quantidade de
  conexões EXPIRADA do espaço.
- percentual em GET /envelopes é inteiro, truncado para baixo (69,99% vira
  69), para nunca mostrar uma faixa que ainda não gerou alerta.
- As respostas trazem, além dos ids, os nomes de exibição: nome da categoria,
  apelido da conta e nome da instituição.
- Ordenação: transações por data decrescente e depois por id; alertas,
  auditoria (criadoEm) e conexões (consentidoEm) pela data mais recente
  primeiro; contas por apelido;
  envelopes pelo nome da categoria; regras de categorização por ordem;
  instituições, categorias e usuários por nome.

## Visual
- Tokens: azul #2F5BEA (marca), verde #12B886 (entradas), âmbar #F0A202
  (atenção), vermelho #E5484D (saídas), violeta #7C4DFF (investimentos).
- Neutros pela escala slate do Tailwind, fundo #F8FAFC, cartões brancos com
  raio de 12 px, espaçamentos pela escala padrão do Tailwind.
- Sem tema escuro. Largura mínima de tela: 360 px.
- Tipografia pela escala padrão do Tailwind: valores em destaque em text-3xl
  semibold, títulos em text-xl semibold, corpo em text-sm ou text-base.
- Contraste mínimo de 4,5:1 para texto (WCAG AA). O âmbar não é usado como
  cor de texto sobre fundo claro. A cor nunca é o único sinal de um estado.

## Fechamento de casos de borda
- Recorrência conta uma vez por ocorrência dentro da janela. Como a janela
  tem 31 datas, um dia_previsto pode ocorrer duas vezes, e nesse caso conta
  duas.
- GET /comprometido aceita dias de 1 a 90, com padrão 30. GET /envelopes
  aceita mes no formato AAAA-MM, com padrão no mês corrente.
- Listas paginadas: transações, alertas, auditoria e GET /admin/usuarios. As
  outras listas devolvem um array simples.
- detalhes do erro é uma lista de { campo, mensagem }, preenchida só em
  ENTRADA_INVALIDA e vazia nos outros códigos.
- Fonte de dados sem cenário: cada instituição do catálogo tem uma carga
  padrão de contas, transações e faturas, usada por qualquer espaço que se
  conecte a ela sem ter cenário próprio. O cenário de uma persona substitui a
  carga padrão daquela instituição para aquele espaço.
- Exclusão de conta com outro membro no espaço: as conexões consentidas por
  quem saiu são apagadas por inteiro, com os dados delas, em vez de ficarem
  como REVOGADA. A exclusão grava CONTA_EXCLUIDA na auditoria do espaço.
- Uma conexão passa a EXPIRADA no agendador, em toda sincronização e em toda
  leitura da lista de conexões. No modo demonstração os handlers fazem essa
  checagem.
- Sincronizar conexão EXPIRADA ou REVOGADA responde 409. Renovar uma EXPIRADA
  quando já existe outra ATIVA da mesma instituição responde 409. Conectar
  instituição inativa responde 409.
- Um alerta permanece depois que a condição deixa de valer. Ele é apagado
  junto com a fatura ou o envelope de origem.
- Mudar uma regra de categorização não recategoriza transações já
  importadas.
- O convite só pode ser aceito por quem tem o mesmo e-mail do convite; outro
  e-mail responde 403. A auditoria do espaço antigo apagado no aceite sai
  junto com ele.
- O papel no espaço usado para autorizar é o que o guard lê do banco a cada
  requisição. O papelEspaco do token é só informativo.
- Administrador: GET /me devolve o usuário com espaço nulo, DELETE /me
  responde 403 e alterar o plano de um administrador responde 409.
- conta.saldo é fixo, vindo da carga. A sincronização não o recalcula.
- O agente que monta a carga define as descrições das transações e as regras
  de categorização, com ao menos uma regra para cada categoria padrão.
- No modo demonstração, cadastro, convite e exclusão de conta funcionam em
  memória.
- O frontend chama a API direto, com CORS liberado para a origem do
  frontend local.
- Cor de texto: os tokens verde e vermelho não atingem o contraste mínimo
  como texto sobre fundo claro. Para texto use as variantes escuras
  #087F5B (entradas) e #C92A2A (saídas). Os tokens originais ficam para
  fundo, ícone, barra e gráfico.

# Acréscimos à arquitetura (os únicos permitidos)
- R14, alerta de vencimento: um alerta do tipo VENCIMENTO por fatura FECHADA
  que vence em até 3 dias.
- R15, exclusão de conta: remove o usuário. Se ele era o único membro, o
  espaço, os dados e os registros de auditoria do espaço saem juntos, e não
  se grava CONTA_EXCLUIDA. Se havia outro membro, as conexões
  consentidas por quem saiu são apagadas por inteiro, com os dados delas.
- Rota POST /conexoes/{id}/renovar: define novo prazo e volta o status para
  ATIVA. Só quem deu o consentimento pode renovar.
- Coluna alerta.chave, única junto com espaco_id, formada por tipo,
  referência e período (por exemplo ENVELOPE:<envelopeId>:2026-12:90,
  FATURA:<faturaId>, VENCIMENTO:<faturaId>). Os alertas são criados por
  upsert nessa chave.
- Coluna regra_categorizacao.ordem, inteira, que define a prioridade.
- Coluna transacao.compra_id, uuid opcional, igual em todas as parcelas de
  uma mesma compra.
- Coluna transacao.id_externo, texto, única junto com conta_id.
- Coluna registro_auditoria.espaco_id, opcional. registro_auditoria.usuario_id
  passa a ser opcional e fica nulo quando o usuário é excluído.

# Carga fictícia
- Instituições com nomes inventados: ao menos dois bancos, uma carteira
  digital e uma corretora. Registre que os nomes precisam ser conferidos
  contra empresas reais antes da publicação.
- Usuários e cenários obrigatórios:
  - Camila, espaço individual Norte+: 3 conexões e uma quarta instituição
    do catálogo ainda não conectada, para a demonstração do fluxo de conexão;
    2 cartões e investimentos
    em corretora; fatura em formação maior que o livre para gastar (R11);
    envelope de Alimentação em 92% (alertas de 70% e 90%); compras parceladas
    com parcelas nos próximos 30 dias; quatro assinaturas recorrentes.
  - Rodrigo e Letícia, espaço compartilhado Norte+: cada um consentiu parte
    das conexões (R4); envelope de Mercado estourado (alerta de 100%); fatura
    fechada vencendo em 2 dias (R14).
  - Marcos, espaço individual Free: 2 conexões ativas, para mostrar o limite
    na terceira (R2); livre para gastar negativo; uma conexão com
    consentimento a 5 dias de expirar.
  - Admin, sem espaço.
- As transações que sustentam os cenários de envelope usam o campo
  diaDoMesCorrente no lugar de diasAPartirDeHoje. O dia é limitado a hoje, de
  modo que os percentuais valem em qualquer dia do mês.
- Cada titular tem ao menos 90 dias de transações, com salário e saídas nas
  categorias padrão: Alimentação, Mercado, Transporte, Moradia, Saúde, Lazer,
  Assinaturas, Compras, Educação, Investimentos, Transferências e Outros.

# Tarefa
Crie o diretório .ai/ com exatamente estes quatro arquivos:

.ai/
├── standards.md        # Convenções de código e estilo
├── architecture.md     # Decisões de alto nível (ADRs)
├── tech-stack.md       # Versões e libs permitidas
└── business-rules.md   # Lógica de negócio e domínio

# Requisitos por arquivo
## standards.md
- Nomes de arquivos, classes, funções, rotas e campos JSON, com um exemplo de
  cada.
- Idioma: termos do domínio em português sem acento (Conexao, Transacao),
  sufixos técnicos em inglês (ConexaoService).
- Estrutura de pastas de cada workspace.
- Contrato da API: formato de erro, paginação, validação de entrada e os
  corpos das rotas de escrita.
- Regras de teste: o que precisa de teste e com qual ferramenta.
- Tokens visuais e regras de acessibilidade.

## architecture.md
- Um ADR por decisão, no formato: Status, Decisão, Contexto, Consequência para
  a IA. Cubra no mínimo: monólito em camadas, monorepo, domínio compartilhado,
  fonte de dados fictícia, modo demonstração, isolamento por espaço,
  autenticação, agendador, dinheiro em centavos, datas relativas, chave de
  idempotência do alerta.
- Um diagrama Mermaid das camadas e dos dois modos de execução.
- A lista dos acréscimos ao modelo de dados da Aula 1.

## tech-stack.md
- Tabela com biblioteca, versão e uso, separada por workspace.
- Lista do que é proibido (por exemplo: Redis, filas, outro ORM, biblioteca de
  estado global, CSS-in-JS, biblioteca de datas).
- Comandos para instalar, subir o banco, popular os dados e rodar cada modo.
- Variáveis de ambiente e portas.

## business-rules.md
- Glossário do domínio.
- As regras R1 a R15 com fórmula ou critério verificável e um exemplo numérico
  quando houver cálculo.
- Matriz de permissões por papel e diferenças entre os planos Free e Norte+.
- A carga fictícia: instituições, usuários e o cenário de cada um.

# Restrições
- Escreva em português do Brasil.
- Cada regra deve ser específica e verificável. Não use termos como "código
  limpo" ou "boas práticas" sem dizer o que significam aqui.
- Não crie nenhum arquivo fora de .ai/ e não escreva código de aplicação.
- Não use nomes de instituições financeiras reais nem dados pessoais reais.
- Tudo o que está em "Decisões já tomadas" e em "Acréscimos à arquitetura" é
  decisão fechada: escreva como regra, não como ponto em aberto.
- Se ainda assim faltar definição para algum ponto, registre a lacuna numa
  seção "Pontos em aberto" do arquivo correspondente e não decida sozinho.

# Formato de saída
Os quatro arquivos Markdown criados em .ai/ e, ao final, uma lista curta com os
pontos em aberto que restarem.
```
