# Prompt de implementação

Use este prompt em modo agente, na raiz do repositório, depois de o prompt de contexto ter criado a pasta `.ai/`.

```text
# Papel
Aja como um engenheiro sênior do Norte. Você implementa o MVP do zero neste
repositório, seguindo a documentação de contexto que já existe em .ai/.

# Antes de escrever qualquer código
1. Leia os quatro arquivos de .ai/ por inteiro: business-rules.md,
   architecture.md, tech-stack.md e standards.md. Eles são a especificação.
   Onde este prompt e a .ai/ divergirem, vale a .ai/.
   Leia também docs/arquitetura/arquitetura.md e docs/arquitetura/norte.dbml,
   que trazem as funcionalidades, as rotas e as colunas de cada tabela. Onde
   eles e a .ai/ divergirem, vale a .ai/.
2. As versões das bibliotecas são recentes. Antes de usar a API de NestJS 12,
   Prisma 7, Vite 8, Tailwind CSS 4, MSW 3, React Router 7 ou TypeScript 6,
   consulte a documentação oficial da versão. Não escreva configuração de
   memória.
3. Crie PROGRESSO.md na raiz com a lista das etapas abaixo. Atualize o arquivo
   ao fim de cada etapa com: o que foi entregue, os comandos de verificação e
   o resultado, as decisões tomadas e as dificuldades encontradas.

# Objetivo
Um MVP que roda de duas formas com as mesmas telas:
- modo completo, local: API NestJS, PostgreSQL em contêiner e frontend React;
- modo demonstração: só o frontend, com MSW e a carga fictícia, pronto para
  virar site estático.
A ordem de prioridade do que precisa funcionar bem é: conectar instituição,
visão consolidada, comprometido nos próximos 30 dias, alertas. Depois
envelopes e central de privacidade. Administração por último.

# Etapas
Execute uma etapa por vez, na ordem. Só passe para a seguinte quando os
critérios de aceite da atual estiverem cumpridos e registrados em
PROGRESSO.md. Faça um commit ao fim de cada etapa.

## Etapa 1: esqueleto do monorepo
- package.json da raiz com os workspaces e os scripts de tech-stack.md,
  tsconfig base, ESLint, Prettier, .gitignore, .env.example,
  docker-compose.yml com o serviço db, README inicial.
- Os quatro workspaces criados, cada um com package.json e um ponto de entrada
  mínimo.
- Aceite: npm install termina sem erro; npm run lint e npm run typecheck
  passam. Se algum pacote não for compatível com uma versão decidida em
  tech-stack.md, pare e relate. Não troque versão por conta própria.

## Etapa 2: packages/domain
- Tipos e enums do domínio, contratos de requisição e resposta de todas as
  rotas, datas.ts, dinheiro.ts e uma função pura para cada regra de cálculo:
  comprometido, livre para gastar, saldo consolidado, consumo e faixas de
  envelope, alertas e chave do alerta, categorização, limites de plano,
  formatação de dinheiro e de mês.
- Aceite: todos os exemplos numéricos e casos de borda de business-rules.md e
  de standards.md existem como teste e passam.

## Etapa 3: packages/fixtures
- Catálogo de instituições, categorias e regras de categorização; um arquivo
  por instituição; os espaços e usuários de demonstração; a função que
  resolve as datas relativas.
- Aceite: um teste por persona confere, com uma data fixa, os resultados que
  business-rules.md espera (livre para gastar, comprometido, faixas de
  envelope, alertas). Rode os testes também simulando o dia 1 e o último dia
  do mês.

## Etapa 4: base da API
- Schema do Prisma a partir do modelo de dados e dos acréscimos listados em
  architecture.md, primeira migração, seed com a carga fictícia.
- Autenticação (cadastro, login, guard), filtro global de erro, pipe de
  validação, Swagger, isolamento por espaço nos repositories.
- Aceite: docker compose up -d db, npm run db:migrate e npm run db:seed
  funcionam; login de cada usuário de demonstração devolve token; os testes
  do guard e do isolamento por espaço passam.

## Etapa 5: recursos da API
Na ordem: instituições; conexões com a fonte de dados fictícia, sincronização
e renovação; contas e resumo; comprometido; alertas; transações; envelopes;
espaço e convites; privacidade; admin; agendador.
- Aceite: todas as rotas descritas na .ai/ respondem; os testes
  exigidos em standards.md passam; para cada persona, GET /resumo e
  GET /comprometido devolvem os valores esperados em business-rules.md.

## Etapa 6: base do frontend
- Vite, Tailwind com os tokens, fonte Inter, cliente HTTP, hooks por recurso,
  rotas, layout responsivo com navegação, telas de login e cadastro, estados
  de carregando, vazio e erro.
- Aceite: npm run dev sobe API e web; é possível entrar com um usuário de
  demonstração e ver uma página autenticada em 360 px e em 1280 px de
  largura.

## Etapa 7: telas
Na ordem: conexões (lista, conectar, renovar, revogar); painel com saldo
consolidado, cartões, comprometido e livre para gastar; comprometido
detalhado; central de alertas; extrato com filtros e reclassificação;
envelopes; espaço e convite; central de privacidade; administração.
- Aceite: os testes de tela exigidos em standards.md passam; o fluxo
  "conectar a quarta instituição da Camila e ver o painel mudar" funciona no
  modo completo.

## Etapa 8: modo demonstração
- Handlers do MSW para todas as rotas usadas pelas telas, estado em memória,
  recálculo de alertas, botões "Entrar como", botão "Reiniciar demonstração",
  roteamento por hash e base relativo.
- Aceite: npm run dev:demo funciona sem a API e sem o banco; npm run
  build:demo gera o site estático; servindo a pasta gerada em um subcaminho,
  o mesmo fluxo da etapa 7 funciona; os testes que comparam handlers e API
  passam.

## Etapa 9: fechamento
- README completo: pré-requisitos, como rodar cada modo, credenciais de
  demonstração, roteiro de demonstração por persona, como rodar os testes.
- Workflow do GitHub Actions conforme tech-stack.md.
- Aceite: npm run lint, npm run typecheck, npm test, npm run build e npm run
  build:demo passam a partir de um clone limpo com npm ci. PROGRESSO.md está
  completo.

# Restrições
- Não altere nada em .ai/, em prompts/ nem em docs/arquitetura/.
- Use só as bibliotecas de tech-stack.md.
- Nenhuma regra de cálculo fora de packages/domain.
- Nenhum dado real: nomes de pessoas e de instituições são fictícios. Nenhuma
  chamada a serviço externo em tempo de execução.
- Não crie funcionalidade, rota, tela ou coluna que não esteja na .ai/.
- Se faltar definição para implementar algo, não invente: registre em
  PROGRESSO.md, siga com o que não depende disso e relate no fim.
- Git: se a pasta não for um repositório, rode git init. Um commit por etapa,
  em inglês, no padrão Conventional Commits, sem linhas de coautoria. Não crie
  remoto, não faça push e não publique nada.
- Não grave segredo em arquivo versionado. O .env fica fora do git.
- Corrija a causa de um teste que falha. Não apague nem desative teste para
  passar.

# Formato de saída
Ao terminar, ou ao parar por um bloqueio, responda com:
1. a etapa em que parou e o estado de cada etapa;
2. a saída resumida dos comandos de aceite da última etapa concluída;
3. as definições que faltaram e o que ficou sem implementar por causa delas;
4. as dificuldades encontradas com o agente e com as versões das bibliotecas.
```
