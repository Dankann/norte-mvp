# Arquitetura do Norte (documento da Aula 1)

Cópia do documento de arquitetura entregue na Aula 1, mantida aqui como referência para os agentes. As decisões posteriores estão em `.ai/`, que prevalece onde houver divergência. O modelo de dados está em [norte.dbml](norte.dbml).

O Norte é um aplicativo de organização financeira pessoal para quem usa várias instituições financeiras. Ele reúne contas, cartões e investimentos em um só lugar e mostra quanto do dinheiro dos próximos 30 dias já está comprometido com faturas, parcelas e assinaturas. O projeto vem da trilha Startup One do grupo, e esta arquitetura cobre o MVP web que será implementado na Aula 2.

Na Aula 2 o MVP roda localmente com dados mockados. Por isso a integração real com o Open Finance fica fora deste desenho: os dados das instituições vêm de uma carga fictícia, isolada em um módulo próprio do backend.

### Funcionalidades principais

| # | Funcionalidade | O que o usuário faz |
|---|---|---|
| F1 | Cadastro e login | Cria a conta com e-mail e senha e entra no sistema |
| F2 | Conexão de instituições | Escolhe uma instituição do catálogo, define escopos e prazo do consentimento (3, 6 ou 12 meses) e recebe as contas daquela instituição |
| F3 | Visão consolidada | Vê o saldo somado de todas as contas, separado por instituição e por tipo de conta |
| F4 | Extrato unificado | Consulta as transações de todas as contas em uma lista só, com filtros e busca, já categorizadas; pode reclassificar uma transação |
| F5 | Comprometido | Vê as faturas em formação, as parcelas futuras e as assinaturas recorrentes, com o total comprometido nos próximos 30 dias e o valor livre para gastar |
| F6 | Alertas | Recebe avisos na central do app antes de a fatura ou um envelope estourar |
| F7 | Orçamento por envelopes | Define um limite mensal por categoria e acompanha o consumo |
| F8 | Central de privacidade | Lista os consentimentos, revoga uma conexão, exporta os dados em CSV ou JSON, exclui a conta e consulta a trilha de auditoria |
| F9 | Espaço compartilhado | Convida um segundo titular, que passa a ver e gerenciar tudo junto com o titular |
| F10 | Administração | A equipe do Norte mantém o catálogo de instituições, as categorias e as regras de categorização, e acompanha métricas de uso |

### Tipos de usuários e permissões

Todo dado financeiro pertence a um espaço. Cada usuário participa de um único espaço, como titular ou como segundo titular. O plano (Free ou Norte+) é do espaço.

| Ação | Titular | Segundo titular | Administrador |
|---|---|---|---|
| Ver saldos, extrato, comprometido e alertas do espaço | Sim | Sim | Não |
| Conectar instituição e sincronizar | Sim | Sim | Não |
| Revogar conexão | Só as que ele consentiu | Só as que ele consentiu | Não |
| Reclassificar transação e gerenciar envelopes | Sim | Sim | Não |
| Convidar ou remover o segundo titular | Sim | Não | Não |
| Exportar os dados do espaço | Sim | Sim | Não |
| Excluir a própria conta | Sim | Sim | Não |
| Ver a trilha de auditoria do espaço | Sim | Sim | Não |
| Manter instituições, categorias padrão e regras | Não | Não | Sim |
| Bloquear usuário e alterar o plano de um espaço | Não | Não | Sim |
| Ver métricas agregadas de uso | Não | Não | Sim |

O administrador nunca acessa saldos nem transações de um espaço. As métricas dele são contagens: usuários, conexões por instituição, taxa de categorização automática.

Diferenças por plano:

| Recurso | Free | Norte+ |
|---|---|---|
| Conexões ativas | Até 2 | Ilimitadas |
| Visão consolidada, extrato, comprometido, alertas, envelopes | Sim | Sim |
| Central de privacidade | Sim | Sim |
| Espaço compartilhado com segundo titular | Não | Sim |

### Diagrama de arquitetura

O backend é um monólito em camadas: controllers recebem as requisições, serviços concentram as regras de negócio e repositórios falam com o banco. O agendador roda dentro do mesmo processo.

```mermaid
flowchart TB
    subgraph FE["Frontend (SPA web responsiva)"]
        UI["Telas: painel, extrato, comprometido,<br/>envelopes, alertas, privacidade, admin"]
        CLI["Cliente HTTP + guarda do token"]
        UI --> CLI
    end

    subgraph BE["Backend (monólito em camadas)"]
        CTRL["Controllers REST /api/v1<br/>autenticação JWT e checagem de papel"]
        SVC["Serviços: contas, transações, comprometido,<br/>envelopes, alertas, espaço, privacidade, admin"]
        REPO["Repositórios (ORM)"]
        JOB["Agendador<br/>sincronização 4x ao dia e cálculo de alertas"]
        FONTE["Fonte de dados financeiros<br/>(carga fictícia em JSON)"]
        CTRL --> SVC
        JOB --> SVC
        SVC --> REPO
        SVC --> FONTE
    end

    subgraph DB["Banco de dados relacional"]
        PG[("PostgreSQL")]
    end

    CLI -- "HTTPS + JSON" --> CTRL
    REPO --> PG
```

| Camada | Responsabilidade | Não faz |
|---|---|---|
| Frontend | Telas, navegação, formulários, gráficos, guarda do token | Regra de negócio e cálculo de comprometido |
| Controllers | Validação de entrada, autenticação, checagem de papel e de espaço | Acesso direto ao banco |
| Serviços | Regras de negócio, categorização, cálculo de comprometido e de alertas, limites de plano | Detalhes de HTTP ou de SQL |
| Repositórios | Consultas e gravação, sempre filtradas pelo espaço do usuário | Regra de negócio |
| Agendador | Dispara a sincronização e o recálculo de alertas | Lógica própria: chama os mesmos serviços da API |
| Fonte de dados | Entrega contas, transações e faturas de uma instituição | Persistência |

### Entidades principais e relacionamentos

```mermaid
erDiagram
    USUARIO ||--|| MEMBRO_ESPACO : participa
    ESPACO ||--|{ MEMBRO_ESPACO : tem
    ESPACO ||--o{ CONVITE : emite
    ESPACO ||--o{ CONEXAO : possui
    USUARIO ||--o{ CONEXAO : consente
    INSTITUICAO ||--o{ CONEXAO : origina
    CONEXAO ||--|{ CONTA : traz
    CONTA ||--o{ TRANSACAO : registra
    CONTA ||--o{ FATURA : fecha
    FATURA ||--o{ TRANSACAO : agrupa
    CATEGORIA ||--o{ TRANSACAO : classifica
    CATEGORIA ||--o{ REGRA_CATEGORIZACAO : aplica
    CATEGORIA ||--o{ ENVELOPE : limita
    ESPACO ||--o{ ENVELOPE : define
    ESPACO ||--o{ RECORRENCIA : detecta
    ESPACO ||--o{ ALERTA : recebe
    USUARIO ||--o{ REGISTRO_AUDITORIA : gera

    USUARIO {
        uuid id PK
        string nome
        string email UK
        string senha_hash
        string papel_sistema "USUARIO ou ADMIN"
        string status "ATIVO ou BLOQUEADO"
    }
    ESPACO {
        uuid id PK
        string nome
        string plano "FREE ou NORTE_PLUS"
    }
    MEMBRO_ESPACO {
        uuid espaco_id FK
        uuid usuario_id FK
        string papel "TITULAR ou SEGUNDO_TITULAR"
    }
    CONVITE {
        uuid id PK
        uuid espaco_id FK
        string email
        string token UK
        string status "PENDENTE, ACEITO ou EXPIRADO"
        datetime expira_em
    }
    INSTITUICAO {
        uuid id PK
        string nome
        string tipo "BANCO, CARTEIRA ou CORRETORA"
        boolean ativa
    }
    CONEXAO {
        uuid id PK
        uuid espaco_id FK
        uuid usuario_id FK
        uuid instituicao_id FK
        string escopos
        string status "ATIVA, REVOGADA ou EXPIRADA"
        datetime consentido_em
        datetime expira_em
        datetime ultima_sinc_em
    }
    CONTA {
        uuid id PK
        uuid conexao_id FK
        string tipo "CORRENTE, POUPANCA, CARTAO ou INVESTIMENTO"
        string apelido
        decimal saldo
        decimal limite
        int dia_fechamento
        int dia_vencimento
    }
    TRANSACAO {
        uuid id PK
        uuid conta_id FK
        uuid categoria_id FK
        uuid fatura_id FK
        date data
        string descricao
        decimal valor
        string tipo "ENTRADA ou SAIDA"
        int parcela_atual
        int parcelas_total
        boolean categoria_manual
    }
    FATURA {
        uuid id PK
        uuid conta_id FK
        date fechamento
        date vencimento
        decimal valor_parcial
        string status "ABERTA, FECHADA ou PAGA"
    }
    RECORRENCIA {
        uuid id PK
        uuid espaco_id FK
        uuid conta_id FK
        string descricao
        decimal valor_estimado
        int dia_previsto
    }
    CATEGORIA {
        uuid id PK
        string nome
    }
    REGRA_CATEGORIZACAO {
        uuid id PK
        uuid categoria_id FK
        string padrao_descricao
    }
    ENVELOPE {
        uuid id PK
        uuid espaco_id FK
        uuid categoria_id FK
        string mes "AAAA-MM"
        decimal limite
    }
    ALERTA {
        uuid id PK
        uuid espaco_id FK
        string tipo "FATURA, ENVELOPE ou VENCIMENTO"
        string mensagem
        boolean lido
        datetime criado_em
    }
    REGISTRO_AUDITORIA {
        uuid id PK
        uuid usuario_id FK
        string acao
        string detalhe
        datetime criado_em
    }
```

O mesmo modelo está em DBML no arquivo [norte.dbml](norte.dbml), com tipos, enums, chaves e índices.

O comprometido não tem tabela própria. O serviço calcula o valor a cada consulta somando três partes: faturas abertas com vencimento na janela, parcelas futuras (transações em que `parcela_atual` é menor que `parcelas_total`) e recorrências com dia previsto na janela.

### Regras de negócio

| # | Regra |
|---|---|
| R1 | Toda consulta e toda gravação de dado financeiro é filtrada pelo espaço do usuário autenticado |
| R2 | Um espaço Free aceita no máximo 2 conexões ativas; a terceira é recusada com a indicação do plano Norte+ |
| R3 | Só um espaço Norte+ pode convidar um segundo titular, e cada espaço tem no máximo dois membros |
| R4 | No espaço compartilhado os dois titulares veem e gerenciam tudo; a única exceção é a revogação, que cabe a quem deu o consentimento |
| R5 | Revogar uma conexão interrompe a sincronização e apaga as contas, transações e faturas que vieram dela |
| R6 | Uma conexão expira no fim do prazo do consentimento e deixa de sincronizar até ser renovada |
| R7 | A categorização automática aplica as regras do administrador sobre a descrição da transação; uma categoria definida pelo usuário nunca é sobrescrita |
| R8 | Comprometido em 30 dias = faturas abertas + parcelas futuras + recorrências com data na janela |
| R9 | Livre para gastar = saldo das contas correntes menos o comprometido em 30 dias |
| R10 | Cada envelope gera um alerta ao atingir 70%, 90% e 100% do limite, uma vez por faixa em cada mês |
| R11 | Um alerta de fatura é criado quando a fatura em formação supera o valor livre para gastar |
| R12 | Conexão, revogação, exportação, convite e exclusão de conta gravam um registro na trilha de auditoria |
| R13 | O administrador não lê saldos nem transações; as métricas dele são agregadas |

### Endpoints da API

Prefixo `/api/v1`. Todas as rotas exigem o token, menos cadastro, login e aceite de convite.

| Método | Rota | Descrição | Quem |
|---|---|---|---|
| POST | `/auth/cadastro` | Cria usuário e espaço | Público |
| POST | `/auth/login` | Devolve o token JWT | Público |
| GET | `/me` | Dados do usuário, do espaço e do plano | Titulares |
| DELETE | `/me` | Exclui a conta | Titulares |
| GET | `/instituicoes` | Catálogo de instituições ativas | Titulares |
| GET | `/conexoes` | Conexões e consentimentos do espaço | Titulares |
| POST | `/conexoes` | Conecta uma instituição (instituição, escopos, prazo) | Titulares |
| POST | `/conexoes/{id}/sincronizar` | Sincroniza sob demanda | Titulares |
| DELETE | `/conexoes/{id}` | Revoga o consentimento | Quem consentiu |
| GET | `/resumo` | Saldo consolidado, comprometido em 30 dias e livre para gastar | Titulares |
| GET | `/contas` | Contas do espaço com saldo | Titulares |
| GET | `/transacoes` | Extrato unificado com filtros `conta`, `categoria`, `de`, `ate`, `q`, `pagina` | Titulares |
| PATCH | `/transacoes/{id}` | Reclassifica a categoria | Titulares |
| GET | `/comprometido` | Faturas, parcelas e recorrências na janela `dias` | Titulares |
| GET | `/categorias` | Categorias disponíveis | Titulares |
| GET | `/envelopes` | Envelopes do mês com o consumo | Titulares |
| POST | `/envelopes` | Cria envelope | Titulares |
| PATCH | `/envelopes/{id}` | Altera o limite | Titulares |
| DELETE | `/envelopes/{id}` | Remove envelope | Titulares |
| GET | `/alertas` | Central de alertas | Titulares |
| PATCH | `/alertas/{id}` | Marca como lido | Titulares |
| GET | `/espaco` | Membros e convites do espaço | Titulares |
| POST | `/espaco/convites` | Convida o segundo titular | Titular |
| POST | `/convites/{token}/aceitar` | Aceita o convite | Público, com token do convite |
| DELETE | `/espaco/membros/{usuarioId}` | Remove o segundo titular | Titular |
| GET | `/privacidade/auditoria` | Trilha de auditoria do espaço | Titulares |
| GET | `/privacidade/exportacao` | Exporta os dados, `formato` igual a `csv` ou `json` | Titulares |
| GET, POST, PATCH | `/admin/instituicoes` | Mantém o catálogo | Administrador |
| GET, POST, PATCH | `/admin/categorias` | Mantém as categorias padrão | Administrador |
| GET, POST, DELETE | `/admin/regras-categorizacao` | Mantém as regras | Administrador |
| GET | `/admin/usuarios` | Lista usuários, sem dados financeiros | Administrador |
| PATCH | `/admin/usuarios/{id}` | Bloqueia ou altera o plano do espaço | Administrador |
| GET | `/admin/metricas` | Métricas agregadas | Administrador |

### Tecnologias sugeridas

| Papel | Descrição genérica | Sugestão |
|---|---|---|
| Frontend | SPA web responsiva | React com TypeScript e Vite |
| Estilo e componentes | Biblioteca utilitária de CSS | Tailwind CSS |
| Gráficos | Biblioteca de gráficos | Recharts |
| Backend | Framework web em camadas com API REST | NestJS (Node.js com TypeScript) |
| Acesso a dados | ORM com migrações | Prisma |
| Banco de dados | Banco relacional | PostgreSQL |
| Agendamento | Agendador no próprio processo | `@nestjs/schedule` |
| Autenticação | Token JWT único e hash de senha | `@nestjs/jwt` e Argon2id |
| Validação | Validação dos DTOs na entrada | `class-validator` |
| Contrato da API | Documentação gerada do código | OpenAPI com Swagger |
| Testes | Unitários nos serviços | Jest |
| Ambiente local | Contêineres para banco e aplicação | Docker Compose |
| Fonte de dados | Carga fictícia versionada no repositório | Arquivos JSON por instituição |

React, NestJS e PostgreSQL já eram a recomendação do documento de idealização do Norte. Ficaram fora do MVP o aplicativo Flutter, o Redis e a fila de mensagens que aparecem lá.

### Fluxos principais

Conectar uma instituição:

```mermaid
sequenceDiagram
    actor T as Titular
    participant W as SPA
    participant A as API
    participant F as Fonte de dados
    participant B as Banco de dados

    T->>W: Escolhe instituição, escopos e prazo
    W->>A: POST /conexoes
    A->>B: Conta conexões ativas do espaço
    alt Espaço Free com 2 conexões
        A-->>W: 403 limite do plano
        W-->>T: Oferece o Norte+
    else Dentro do limite
        A->>B: Grava conexão ATIVA e auditoria
        A->>F: Pede contas, transações e faturas
        F-->>A: Carga fictícia da instituição
        A->>A: Categoriza pelas regras
        A->>B: Grava contas, transações e faturas
        A-->>W: 201 conexão criada
        W-->>T: Painel consolidado atualizado
    end
```

Sincronização agendada e alertas:

```mermaid
sequenceDiagram
    participant J as Agendador
    participant S as Serviços
    participant F as Fonte de dados
    participant B as Banco de dados
    actor T as Titular

    J->>S: Dispara 4x ao dia
    S->>B: Lista conexões ATIVAS e marca as vencidas como EXPIRADA
    loop Cada conexão ativa
        S->>F: Pede novidades desde a última sincronização
        F-->>S: Transações e faturas novas
        S->>S: Categoriza e detecta recorrências
        S->>B: Grava e atualiza ultima_sinc_em
    end
    S->>S: Recalcula comprometido e consumo dos envelopes
    S->>B: Cria alertas de fatura e de envelope (70, 90, 100%)
    T->>S: GET /alertas ao abrir o app
    S-->>T: Alertas não lidos
```

Convite do segundo titular:

```mermaid
sequenceDiagram
    actor T as Titular
    actor P as Parceiro
    participant A as API
    participant B as Banco de dados

    T->>A: POST /espaco/convites (e-mail)
    A->>B: Confere plano Norte+ e vaga no espaço
    A->>B: Grava convite PENDENTE e auditoria
    A-->>T: Link do convite
    T->>P: Envia o link
    P->>A: POST /convites/{token}/aceitar com cadastro ou login
    A->>B: Valida token e prazo
    A->>B: Cria MEMBRO_ESPACO como SEGUNDO_TITULAR
    A-->>P: Token JWT já no espaço compartilhado
```

No MVP o link do convite aparece na tela para o titular copiar, porque não há envio de e-mail.

Revogação e saída dos dados, em texto:

1. Na central de privacidade o titular vê cada conexão com instituição, escopos, data do consentimento e validade.
2. Ao revogar, a API confere se foi ele quem consentiu, marca a conexão como REVOGADA, apaga contas, transações e faturas daquela conexão e grava a auditoria.
3. A exportação monta um arquivo CSV ou JSON com contas, transações, envelopes e consentimentos do espaço.
4. A exclusão de conta remove o usuário. Se ele era o único membro, o espaço e todos os dados saem juntos; se havia segundo titular, as conexões consentidas por quem saiu são revogadas pela regra R5.

### Fora do escopo desta arquitetura

| Item | Motivo |
|---|---|
| Integração real com Open Finance (provedor certificado, FAPI, mTLS) | O MVP da Aula 2 usa dados mockados |
| MFA, refresh token e biometria | O MVP usa JWT simples; a idealização prevê os três para produção |
| Alertas por e-mail e push | Os alertas ficam na central do app |
| Aplicativo mobile | O MVP é web responsivo |
| Metas e reserva, investimentos detalhados, iniciação de pagamento | Previstos para V2 e V3 na idealização |
| Cobrança da assinatura Norte+ | O plano é alterado pelo administrador |
