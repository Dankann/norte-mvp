# Regras de negócio do Norte

Este arquivo descreve o domínio, as regras R1 a R15, as permissões, os planos e a carga fictícia. As fórmulas daqui são implementadas uma única vez, como funções puras em `packages/domain`, e usadas pela API e pelos handlers do MSW. Os valores dos exemplos estão em reais para leitura; no código e no JSON eles são centavos inteiros (R$ 1.840,00 é `184000`).

## Glossário

| Termo | Significado |
|---|---|
| Espaço | Dono de todo dado financeiro. Tem um plano e um ou dois membros |
| Titular | Membro que criou o espaço. Pode convidar e remover o segundo titular |
| Segundo titular | Membro convidado. Vê e gerencia tudo, menos convidar e remover membro |
| Administrador | Usuário da equipe do Norte. Não participa de espaço e não lê dado financeiro |
| Plano | `FREE` ou `NORTE_PLUS`. Pertence ao espaço |
| Instituição | Item do catálogo: `BANCO`, `CARTEIRA` ou `CORRETORA` |
| Conexão | Consentimento de um usuário para o espaço ler uma instituição. Status `ATIVA`, `EXPIRADA` ou `REVOGADA` |
| Escopo | `CONTAS`, `CARTOES` ou `INVESTIMENTOS`. Define os tipos de conta que a conexão importa |
| Conta | `CORRENTE`, `POUPANCA`, `CARTAO` ou `INVESTIMENTO`. Vem de uma conexão |
| Transação | Lançamento de uma conta. `valor` é sempre positivo e o sentido vem de `tipo` (`ENTRADA` ou `SAIDA`) |
| Compra parcelada | Conjunto de transações com o mesmo `compra_id`, uma por parcela já lançada |
| Parcela futura | Parcela ainda não lançada, projetada pelo cálculo. Não é transação e não pertence a fatura |
| Fatura | Fatura de um cartão, com status `ABERTA` (em formação), `FECHADA` ou `PAGA` |
| Recorrência | Despesa mensal esperada (assinatura), com `valor_estimado` e `dia_previsto`. Vem pronta da carga |
| Janela | Intervalo de hoje até hoje + N dias, com os dois limites inclusos. No painel N é 30 |
| Comprometido | Soma de faturas, parcelas futuras e recorrências que caem na janela |
| Livre para gastar | Saldo das contas `CORRENTE` menos o comprometido em 30 dias |
| Saldo consolidado | Soma dos saldos das contas `CORRENTE`, `POUPANCA` e `INVESTIMENTO` |
| Envelope | Limite mensal de gasto de uma categoria em um espaço |
| Consumo | Soma das saídas da categoria no mês do envelope |
| Faixa | Marca de 70%, 90% ou 100% do limite de um envelope |
| Alerta | Aviso na central do app, do tipo `ENVELOPE`, `FATURA` ou `VENCIMENTO` |
| Carga fictícia | Dados versionados em `packages/fixtures` que substituem o Open Finance |
| Hoje | Data corrente no fuso `America/Sao_Paulo` |

## Permissões por papel

| Ação | Titular | Segundo titular | Administrador |
|---|---|---|---|
| Ver saldos, extrato, comprometido e alertas do espaço | Sim | Sim | Não |
| Conectar instituição e sincronizar | Sim | Sim | Não |
| Renovar conexão | Só as que consentiu | Só as que consentiu | Não |
| Revogar conexão | Só as que consentiu | Só as que consentiu | Não |
| Reclassificar transação e gerenciar envelopes | Sim | Sim | Não |
| Marcar alerta como lido | Sim | Sim | Não |
| Convidar ou remover o segundo titular | Sim | Não | Não |
| Exportar os dados do espaço | Sim | Sim | Não |
| Excluir a própria conta | Sim | Sim | Não |
| Ver a trilha de auditoria do espaço | Sim | Sim | Não |
| Manter instituições, categorias padrão e regras | Não | Não | Sim |
| Bloquear usuário e alterar o plano de um espaço | Não | Não | Sim |
| Ver métricas agregadas de uso | Não | Não | Sim |

Um "Não" nesta tabela é resposta 403 `SEM_PERMISSAO`. O administrador recebe 403 em toda rota financeira e em `DELETE /me`; `GET /me` ele pode chamar, e recebe o usuário com espaço nulo. Um usuário comum recebe 403 em toda rota `/admin`. Pedir um recurso de outro espaço responde 404 `NAO_ENCONTRADO`, nunca 403.

## Planos

| Recurso | Free | Norte+ |
|---|---|---|
| Conexões com status `ATIVA` | Até 2 | Sem limite |
| Visão consolidada, extrato, comprometido, alertas, envelopes | Sim | Sim |
| Central de privacidade | Sim | Sim |
| Convidar segundo titular | Não | Sim |

O plano só muda pelo administrador, em `PATCH /admin/usuarios/{id}`. Rebaixar um espaço de Norte+ para Free mantém as conexões e o segundo titular que já existem. Depois do rebaixamento, só novas conexões acima do limite e novos convites são recusados.

## Regras

### R1. Isolamento por espaço

Toda consulta e toda gravação de dado financeiro leva o `espacoId` do token como filtro. Critério verificável: com o token do espaço A, pedir por id uma conexão, conta, transação, envelope ou alerta do espaço B responde 404, e nenhuma listagem devolve item do espaço B.

### R2. Limite de conexões do plano Free

Um espaço Free aceita no máximo 2 conexões `ATIVA`. Conexões `EXPIRADA` e `REVOGADA` não contam. `POST /conexoes` em um espaço Free que já tem 2 ativas responde 403 `LIMITE_PLANO`, com mensagem que indica o plano Norte+. A mesma checagem vale para renovar uma conexão `EXPIRADA`: se o espaço Free já tem 2 ativas, a resposta é 403 `LIMITE_PLANO`.

Exemplo: Marcos (Free) tem 2 ativas. A terceira é recusada. Se uma delas estiver `EXPIRADA`, ele tem 1 ativa e a nova conexão é aceita.

### R3. Convite e tamanho do espaço

Só um espaço Norte+ convida. Um espaço tem no máximo dois membros. Respostas de `POST /espaco/convites`:

| Situação | Resposta |
|---|---|
| Quem pede não é o titular | 403 `SEM_PERMISSAO` |
| Espaço Free | 403 `LIMITE_PLANO` |
| Espaço já tem dois membros | 409 `CONFLITO` |
| Espaço já tem um convite `PENDENTE` | 409 `CONFLITO` |
| Caso válido | 201, com o convite e o token dele, e auditoria `CONVITE_CRIADO` |

O convite vale 7 dias a partir da criação. Não há envio de e-mail: a tela mostra o link para o titular copiar. Um convite `PENDENTE` com `expira_em` no passado é gravado como `EXPIRADO` na primeira leitura ou tentativa de aceite. Não existe job para isso.

Aceite, em `POST /convites/{token}/aceitar`:

| Situação | Resposta |
|---|---|
| Token de convite inexistente | 404 `NAO_ENCONTRADO` |
| Convite `EXPIRADO` ou `ACEITO` | 409 `CONFLITO` |
| Quem não tem conta envia `{ nome, senha }` | Cria o usuário com o e-mail do convite, como `SEGUNDO_TITULAR` do espaço |
| Quem já tem conta envia corpo vazio e o próprio token de acesso, é o único membro do seu espaço e não tem conexão `ATIVA` | O espaço antigo é apagado e o usuário entra como `SEGUNDO_TITULAR` |
| Quem já tem conta e não cumpre as duas condições acima | 409 `CONFLITO` |
| Quem já tem conta e tem e-mail diferente do e-mail do convite | 403 `SEM_PERMISSAO` |

O convite só pode ser aceito por quem tem o mesmo e-mail do convite. Quando o espaço antigo é apagado no aceite, saem com ele os dados e os registros de auditoria desse espaço. Todo aceite válido marca o convite como `ACEITO`, grava `CONVITE_ACEITO` e devolve um token de acesso novo, já com o espaço compartilhado.

### R4. Tudo compartilhado, menos o consentimento

No espaço compartilhado os dois membros veem e gerenciam os mesmos dados. A exceção é a conexão: revogar e renovar cabem só a `conexao.usuario_id`, que é quem consentiu. O outro membro recebe 403 `SEM_PERMISSAO`. Sincronizar sob demanda é permitido aos dois.

### R5. Revogação

`DELETE /conexoes/{id}`, feito por quem consentiu, executa em uma única transação do Prisma:

1. Marca a conexão como `REVOGADA`. O registro permanece, para o histórico de consentimentos.
2. Apaga as contas da conexão e, com elas, as transações, as faturas e as recorrências ligadas a essas contas.
3. Apaga os alertas `FATURA` e `VENCIMENTO` das faturas apagadas, localizados pela chave.
4. Grava a auditoria `CONEXAO_REVOGADA`.

Depois da transação os alertas do espaço são recalculados. Envelopes não são apagados; o consumo deles cai porque as transações saíram. A conexão revogada deixa de sincronizar. Critério verificável: depois de revogar, `GET /contas` não traz conta daquela conexão e `GET /conexoes` ainda traz a conexão, com status `REVOGADA`.

### R6. Expiração e renovação

Ao conectar, `expira_em` é a data do consentimento mais `prazoMeses`, que só aceita 3, 6 ou 12. Uma conexão `ATIVA` com `expira_em` no passado é gravada como `EXPIRADA` em três momentos: no agendador, em toda sincronização e em toda leitura da lista de conexões (`GET /conexoes`). No modo demonstração os handlers fazem a mesma checagem. Uma conexão `EXPIRADA`:

- não sincroniza: `POST /conexoes/{id}/sincronizar` responde 409 `CONFLITO`, como também responde para uma `REVOGADA`;
- mantém as contas visíveis e somadas nos totais;
- conta em `conexoesDesatualizadas` de `GET /resumo`, e a tela mostra um aviso de dados desatualizados.

A tela avisa que o consentimento vai expirar quando faltam 15 dias ou menos para `expira_em`.

Renovação, em `POST /conexoes/{id}/renovar { prazoMeses }`:

| Situação | Resposta |
|---|---|
| Quem pede não é quem consentiu | 403 `SEM_PERMISSAO` |
| Conexão `REVOGADA` | 409 `CONFLITO` |
| Conexão `EXPIRADA` em espaço Free com 2 ativas | 403 `LIMITE_PLANO` |
| Conexão `EXPIRADA` quando o espaço já tem outra `ATIVA` da mesma instituição | 409 `CONFLITO` |
| Conexão `ATIVA` ou `EXPIRADA`, nos demais casos | `expira_em` passa a ser agora mais `prazoMeses`, o status volta para `ATIVA` e grava-se `CONEXAO_RENOVADA` |

Exemplo: renovar em 2026-12-15 com `prazoMeses` 6 leva `expira_em` para 2027-06-15.

### R7. Categorização

Uma regra casa quando `padrao_descricao` está contido na descrição da transação, sem diferenciar maiúsculas de minúsculas nem acentos. Quando duas regras casam, vence a de menor `ordem`. Sem regra que case, a categoria é "Outros". Uma transação com `categoria_manual` verdadeiro nunca tem a categoria trocada pela categorização automática.

Exemplo: regras `{ padrao: "mercado", categoria: Mercado, ordem: 10 }` e `{ padrao: "pago", categoria: Transferências, ordem: 20 }`. A descrição "MERCADO PAGO*LOJA" casa com as duas e fica em Mercado, porque 10 é menor que 20. A descrição "Padaria Pão Quente" não casa com nenhuma e fica em Outros. O padrão "farmacia" casa com "FARMÁCIA CENTRAL".

`PATCH /transacoes/{id} { categoriaId }` troca a categoria, grava `categoria_manual` verdadeiro e recalcula os alertas do espaço.

A categorização roda quando a transação é importada. Criar, alterar ou apagar uma regra não recategoriza transações já importadas.

### R8. Comprometido

Comprometido em N dias = faturas + parcelas futuras + recorrências, com data na janela de hoje até hoje + N, limites inclusos. Não há tabela para isso; o valor é calculado a cada consulta. Não há deduplicação entre as três partes.

`GET /comprometido` aceita `dias` de 1 a 90, com padrão 30. Valor fora dessa faixa responde 400 `ENTRADA_INVALIDA`. O painel (`GET /resumo`) usa sempre 30.

Faturas: entram as de status `ABERTA` ou `FECHADA` com `vencimento` na janela, pelo `valor_parcial`. Fatura `PAGA` não entra.

Parcelas futuras: as parcelas de uma compra compartilham `transacao.compra_id`. Para cada compra, só a transação de maior `parcela_atual` projeta as restantes. A parcela k, com k de 1 até `parcelas_total - parcela_atual`, vence na data dessa transação mais k meses, no mesmo dia do mês, ou no último dia do mês quando o dia não existe. Entram todas as que caem na janela, cada uma por `transacao.valor`, que é o valor de uma parcela. Transação parcelada sem `compra_id` é tratada como uma compra própria.

Recorrências: entram as que têm `dia_previsto` dentro da janela, pelo `valor_estimado`. Quando o mês não tem o dia previsto, vale o último dia do mês. A recorrência conta uma vez por ocorrência dentro da janela. Como a janela de 30 dias tem 31 datas, um `dia_previsto` pode ocorrer duas vezes, e nesse caso conta duas.

Exemplo de ocorrência dupla: com hoje em 2027-04-05, a janela vai até 2027-05-05. Uma recorrência de R$ 39,90 com `dia_previsto` 5 ocorre em 2027-04-05 e em 2027-05-05 e soma R$ 79,80. Com hoje em 2027-04-06 ela ocorre só em 2027-05-05 e soma R$ 39,90.

Exemplo de data, com hoje em 2026-12-15 (janela de 2026-12-15 a 2027-01-14):

| Item | Data calculada | Entra? |
|---|---|---|
| Fatura `ABERTA` com vencimento em 2026-12-27 | 2026-12-27 | Sim |
| Fatura `ABERTA` com vencimento em 2027-01-19 | 2027-01-19 | Não |
| Transação 4/10 de 2026-11-30, parcela k=1 | 2026-12-30 | Sim |
| A mesma compra, parcela k=2 | 2027-01-30 | Não |
| Recorrência com `dia_previsto` 5 | 2027-01-05 | Sim |
| Recorrência com `dia_previsto` 20 | 2026-12-20 | Sim |

Exemplo de ajuste de fim de mês: uma transação 1/3 de 2027-01-31 projeta a parcela 2 para 2027-02-28 e a parcela 3 para 2027-03-31.

Exemplo numérico (Camila): fatura de R$ 960,00 na janela, parcelas de R$ 350,00 e R$ 189,90, recorrências de R$ 39,90, R$ 21,90, R$ 129,90 e R$ 9,90.

- Parcelas: 350,00 + 189,90 = 539,90
- Recorrências: 39,90 + 21,90 + 129,90 + 9,90 = 201,60
- Comprometido: 960,00 + 539,90 + 201,60 = R$ 1.701,50

### R9. Livre para gastar e saldo consolidado

Livre para gastar = soma de `conta.saldo` das contas `CORRENTE` do espaço menos o comprometido em 30 dias. Poupança, investimento e cartão não entram. O valor pode ser negativo, e a tela o mostra com a cor de saída.

Saldo consolidado = soma de `conta.saldo` das contas `CORRENTE`, `POUPANCA` e `INVESTIMENTO`. Cartão não entra: aparece à parte, com a fatura em formação e o limite. Em conta `CARTAO`, `conta.saldo` guarda o valor da fatura aberta e não é somado a nada.

Exemplo (Camila): contas correntes de R$ 2.300,00 e R$ 650,00 somam R$ 2.950,00. Livre = 2.950,00 - 1.701,50 = R$ 1.248,50. Exemplo negativo (Marcos): 1.430,30 - 2.000,10 = -R$ 569,80.

### R10. Alertas de envelope

Consumo do envelope = soma de `valor` das transações `SAIDA` da categoria do envelope, com `data` no mês do envelope, em todas as contas do espaço. Compra no cartão conta na data da compra. Compra parcelada conta pelo valor de cada parcela já lançada no mês.

Uma faixa f (70, 90 ou 100) está atingida quando `consumoCentavos * 100 >= limiteCentavos * f`. Cada faixa atingida gera um alerta `ENVELOPE` com a chave `ENVELOPE:<envelopeId>:<AAAA-MM>:<faixa>`. Por causa da chave única, cada faixa gera um alerta por envelope e por mês. Se o consumo salta de 60% para 95%, criam-se os alertas de 70% e de 90%. Alterar o limite não apaga alertas já criados e não recria os que já existem.

O `percentual` de `GET /envelopes` é `floor(consumoCentavos * 100 / limiteCentavos)`, inteiro, e pode passar de 100. `GET /envelopes` aceita `mes` no formato `AAAA-MM`, com padrão no mês corrente. `DELETE /envelopes/{id}` apaga o envelope e os alertas `ENVELOPE` dele.

Exemplos com limite de R$ 800,00:

| Consumo | Conta | Percentual | Alertas existentes depois do recálculo |
|---|---|---|---|
| R$ 480,00 | 48.000 × 100 / 80.000 = 60 | 60 | Nenhum |
| R$ 559,99 | 55.999 × 100 / 80.000 = 69,99 | 69 | Nenhum |
| R$ 560,00 | 56.000 × 100 / 80.000 = 70 | 70 | 70 |
| R$ 736,00 | 73.600 × 100 / 80.000 = 92 | 92 | 70 e 90 |
| R$ 760,00 | 76.000 × 100 / 80.000 = 95 | 95 | 70 e 90 |

Mensagem: `Você usou {faixa}% do envelope de {categoria} em {mês}.` Exemplo: "Você usou 90% do envelope de Alimentação em dezembro de 2026."

### R11. Alerta de fatura

Para cada fatura `ABERTA` do espaço, calcula-se o livre para gastar sem essa fatura. Se `valor_parcial` é maior que esse valor, cria-se um alerta `FATURA` com a chave `FATURA:<faturaId>`. Um alerta por fatura.

- Fatura com vencimento fora da janela: o livre sem ela é o próprio livre para gastar.
- Fatura com vencimento na janela: o livre sem ela é o livre para gastar mais o valor dela. Nesse caso a condição equivale a livre para gastar negativo, e isso é o esperado.

Exemplos:

| Caso | Fatura | Livre sem a fatura | Alerta? |
|---|---|---|---|
| Camila, Cartão Solário, vencimento fora da janela | R$ 1.840,00 | R$ 1.248,50 | Sim, 1.840,00 > 1.248,50 |
| Camila, Cartão Timbira, vencimento na janela | R$ 960,00 | 1.248,50 + 960,00 = R$ 2.208,50 | Não |
| Marcos, Cartão Solário, vencimento na janela | R$ 1.489,90 | -569,80 + 1.489,90 = R$ 920,10 | Sim, 1.489,90 > 920,10 |

Mensagem: `A fatura do {apelido} está em {valor}, acima do seu livre para gastar.` Exemplo: "A fatura do Cartão Solário está em R$ 1.840,00, acima do seu livre para gastar."

### R12. Auditoria

Cada registro tem `usuario_id` (quem fez), `espaco_id`, `acao`, `detalhe` e `criado_em`. O detalhe não contém valores financeiros: descreve o objeto da ação, como o nome da instituição ou o e-mail convidado.

| Ação | Quando é gravada |
|---|---|
| `CONEXAO_CRIADA` | `POST /conexoes` com sucesso |
| `CONEXAO_SINCRONIZADA` | Só na sincronização manual. A do agendador não grava |
| `CONEXAO_RENOVADA` | Renovação com sucesso |
| `CONEXAO_REVOGADA` | Toda revogação pela R5, inclusive as causadas por remoção de membro. A exclusão de conta apaga as conexões e não grava esta ação |
| `DADOS_EXPORTADOS` | `GET /privacidade/exportacao` com sucesso |
| `CONVITE_CRIADO` | Convite criado |
| `CONVITE_ACEITO` | Convite aceito |
| `MEMBRO_REMOVIDO` | Titular remove o segundo titular |
| `CONTA_EXCLUIDA` | Exclusão de conta quando resta outro membro no espaço (R15) |

`GET /privacidade/auditoria` devolve os registros com `espaco_id` igual ao espaço do token, do mais recente para o mais antigo.

### R13. Limites do administrador

O administrador não lê saldos nem transações. As métricas de `GET /admin/metricas` são contagens: usuários, conexões por instituição e taxa de categorização automática. `GET /admin/usuarios` não traz dado financeiro.

Taxa de categorização automática = transações com categoria diferente de "Outros" e `categoria_manual` falso, divididas pelo total de transações. Exemplo: de 200 transações, 150 foram categorizadas por regra, 20 foram reclassificadas à mão e 30 estão em Outros. Taxa = 150 / 200 = 75%.

O administrador é criado só pela carga inicial. O token dele tem `espacoId` e `papelEspaco` nulos, e o guard confere só o status dele. Para o administrador, `GET /me` devolve o usuário com o espaço nulo e `DELETE /me` responde 403 `SEM_PERMISSAO`. `PATCH /admin/usuarios/{id}` com `plano` quando o alvo é um administrador responde 409 `CONFLITO`.

### R14. Alerta de vencimento

Para cada fatura `FECHADA` com `vencimento - hoje` entre 0 e 3 dias, inclusive, cria-se um alerta `VENCIMENTO` com a chave `VENCIMENTO:<faturaId>`. Um por fatura. O upsert atualiza a mensagem a cada recálculo, de modo que o número de dias acompanha a data.

Mensagem: `A fatura do {apelido}, de {valor}, vence em {n} dia(s).` Com n igual a 1 o texto é "vence em 1 dia"; com n de 2 ou 3, "vence em {n} dias"; com n igual a 0 o final é "vence hoje".

Exemplo com hoje em 2026-12-15:

| Vencimento da fatura `FECHADA` | n | Alerta |
|---|---|---|
| 2026-12-17 | 2 | "A fatura do Cartão Timbira, de R$ 1.275,40, vence em 2 dias." |
| 2026-12-15 | 0 | "A fatura do Cartão Timbira, de R$ 1.275,40, vence hoje." |
| 2026-12-19 | 4 | Não cria |
| 2026-12-14 | -1 | Não cria |

### R15. Exclusão de conta

`DELETE /me` remove o usuário, em uma transação do Prisma.

| Situação | O que acontece |
|---|---|
| Era o único membro do espaço | Saem o usuário, o espaço, todos os dados do espaço (conexões, contas, transações, faturas, recorrências, envelopes, alertas, convites) e os registros de auditoria do espaço. Não se grava `CONTA_EXCLUIDA` |
| Havia outro membro | As conexões consentidas por quem saiu são apagadas por inteiro: o registro da conexão, as contas, as transações, as faturas, as recorrências e os alertas dessas faturas. Elas não ficam como `REVOGADA`. Grava-se `CONTA_EXCLUIDA` na auditoria do espaço, e o `usuario_id` dos registros de auditoria de quem saiu fica nulo. Os alertas do espaço são recalculados |
| Quem saiu era o titular e havia segundo titular | Além do item anterior, o segundo titular passa a ser `TITULAR` |

### Regras comuns de alerta

- Os alertas são criados por upsert em `(espaco_id, chave)`. O upsert atualiza `mensagem` a cada recálculo e nunca altera `lido`.
- Na API o recálculo é feito por um único service, chamado pelo agendador, pelo seed e depois de cada escrita que muda dado financeiro: conectar, sincronizar, renovar, revogar, reclassificar, criar ou alterar envelope.
- No modo demonstração os handlers recalculam na carga inicial e depois das mesmas escritas, com as mesmas funções de `packages/domain`. Os dois modos mostram os mesmos alertas.
- `{valor}` é o valor em reais: "R$ 1.840,00", e negativo como "-R$ 569,80". `{mês}` é o mês por extenso, em minúsculas, com o ano: "dezembro de 2026".
- `PATCH /alertas/{id} { lido }` é a única forma de mudar `lido`.
- Um alerta permanece depois que a condição deixa de valer. Ele só é apagado junto com a fatura ou o envelope de origem.

### Regras de conexão e sincronização

- Escopos válidos: `CONTAS`, `CARTOES` e `INVESTIMENTOS`. Ao menos um é obrigatório. `CONTAS` importa contas `CORRENTE` e `POUPANCA`, `CARTOES` importa `CARTAO` e `INVESTIMENTOS` importa `INVESTIMENTO`.
- `conexao.escopos` guarda a lista separada por vírgula, sempre na ordem `CONTAS,CARTOES,INVESTIMENTOS`. Quem envia `["CARTOES","CONTAS"]` grava `CONTAS,CARTOES`.
- Um espaço tem no máximo uma conexão `ATIVA` por instituição. Conectar de novo a mesma instituição responde 409 `CONFLITO`. Conectar uma instituição com `ativa` falso também responde 409.
- Ao conectar, a fonte de dados entrega as contas dos tipos permitidos pelos escopos, as faturas, as recorrências e as transações com data até hoje. As transações são categorizadas pela R7 antes de gravar.
- Cada instituição do catálogo tem uma carga padrão de contas, transações e faturas, usada por qualquer espaço que se conecte a ela sem ter cenário próprio. O cenário de uma persona substitui a carga padrão daquela instituição para aquele espaço.
- `conta.saldo` é fixo, vindo da carga. A sincronização não o recalcula.
- As datas da carga de uma conexão são resolvidas com referência no dia em que a conexão foi criada. No seed esse dia é o dia do seed. As sincronizações seguintes usam a mesma referência.
- Cada transação da carga tem um `idExterno`, texto livre e único dentro da conta, gravado em `transacao.id_externo`. A sincronização faz upsert por `(conta_id, id_externo)`, o que a torna idempotente: sincronizar duas vezes seguidas não duplica nada.
- Uma sincronização posterior importa as transações da carga com data até hoje que ainda não existem e atualiza `ultima_sinc_em`. Ela não detecta recorrências novas.
- O agendador roda às 0h, 6h, 12h e 18h de `America/Sao_Paulo`. Em cada execução ele marca as conexões vencidas como `EXPIRADA`, sincroniza as `ATIVA` e recalcula os alertas.

### Remoção do segundo titular

`DELETE /espaco/membros/{usuarioId}`, só pelo titular, em uma transação do Prisma:

1. As conexões que o membro removido consentiu são revogadas pela R5.
2. O membro sai do espaço e recebe um espaço Free individual, novo e vazio, chamado "Espaço de <primeiro nome>", do qual é `TITULAR`.
3. Grava-se `MEMBRO_REMOVIDO` no espaço de origem.

O token antigo do membro removido passa a responder 401, porque ele já não é membro do espaço do token. Ele entra de novo pelo login.

### Exportação

`GET /privacidade/exportacao?formato=json` traz contas, transações, envelopes e consentimentos (as conexões) do espaço. Com `formato=csv` a resposta traz as transações, uma por linha, com instituição, conta e categoria. As duas gravam `DADOS_EXPORTADOS`.

### Cadastro e acesso

- `POST /auth/cadastro { nome, email, senha }` cria um usuário `USUARIO` e um espaço Free chamado "Espaço de <primeiro nome>", com o usuário como `TITULAR`. Senha com no mínimo 8 caracteres. "Camila Duarte" gera "Espaço de Camila".
- O login de um usuário `BLOQUEADO` é recusado com 401.
- A cada requisição o guard confere no banco se o usuário está `ATIVO` e se ainda é membro do espaço do token. Usuário bloqueado ou removido do espaço recebe 401 `NAO_AUTENTICADO`.
- O papel no espaço usado para autorizar é o que o guard lê do banco a cada requisição. O `papelEspaco` do token é só informativo. Um segundo titular promovido pela R15 passa a poder convidar na requisição seguinte, com o mesmo token.
- No modo demonstração, cadastro, convite e exclusão de conta funcionam em memória, com as mesmas regras.

## Carga fictícia

A carga vive em `packages/fixtures`. É a mesma para o seed da API e para os handlers do MSW. Nenhum nome de instituição real e nenhum dado pessoal real entram nela.

### Datas da carga

- `diasAPartirDeHoje`: inteiro relativo ao dia de referência. Zero é hoje, -15 é quinze dias atrás, 12 é daqui a doze dias.
- `diaDoMesCorrente`: dia do mês corrente, limitado a hoje. Com hoje no dia 15, o valor 24 vira dia 15. É o campo usado pelas transações que sustentam os cenários de envelope, para que os percentuais valham em qualquer dia do mês.
- No espaço de um cenário de envelope, toda saída da categoria do envelope que não usa `diaDoMesCorrente` tem `diasAPartirDeHoje` menor ou igual a -31. Assim ela nunca cai no mês corrente e não altera o percentual.
- Os envelopes da carga são do mês corrente do dia de referência.
- Recorrência de cenário: a carga traz `diasAPartirDeHoje`, de 3 a 27, e o `dia_previsto` gravado é o dia do mês dessa data. Com hoje em 2026-12-15 e `diasAPartirDeHoje` 18, a data é 2027-01-02 e o `dia_previsto` é 2. Nessa faixa a recorrência tem exatamente uma ocorrência na janela de 30 dias no dia de referência, porque a ocorrência anterior e a seguinte ficam a pelo menos 28 dias dela. É isso que mantém os valores esperados iguais em qualquer dia do ano, mesmo com a contagem por ocorrência.
- Usuários, espaços, instituições, categorias e compras (`compraId`) têm ids fixos na carga. O token do modo demonstração depende disso para continuar válido depois de recarregar a página.

### Catálogo

| Instituição | Tipo |
|---|---|
| Banco Solário | `BANCO` |
| Banco Timbira | `BANCO` |
| Carteira Trocado | `CARTEIRA` |
| Corretora Cumeeira | `CORRETORA` |

Os nomes são inventados. Antes de qualquer publicação eles precisam ser conferidos contra empresas e marcas reais, e trocados se houver coincidência.

Cada instituição tem uma carga padrão de contas, transações e faturas, com datas relativas e `idExterno`. Ela é entregue a qualquer espaço que se conecte à instituição sem ter cenário próprio, como o de um usuário recém-cadastrado. A carga padrão não tem recorrências. Os cenários abaixo substituem a carga padrão da instituição para o espaço da persona.

Categorias padrão: Alimentação, Mercado, Transporte, Moradia, Saúde, Lazer, Assinaturas, Compras, Educação, Investimentos, Transferências e Outros. A carga traz as regras de categorização, cada uma com `padraoDescricao`, categoria e `ordem`, com ao menos uma regra para cada categoria padrão. O agente que monta a carga define as descrições das transações e as regras, respeitando os valores esperados dos cenários.

### Usuários

| Usuário | E-mail | Papel | Espaço | Plano |
|---|---|---|---|---|
| Camila Duarte | camila@norte.example | `USUARIO`, titular | Espaço de Camila | Norte+ |
| Rodrigo Pires | rodrigo@norte.example | `USUARIO`, titular | Espaço de Rodrigo | Norte+ |
| Letícia Pires | leticia@norte.example | `USUARIO`, segundo titular | Espaço de Rodrigo | Norte+ |
| Marcos Leal | marcos@norte.example | `USUARIO`, titular | Espaço de Marcos | Free |
| Admin Norte | admin@norte.example | `ADMIN` | Nenhum | Não se aplica |

Cada titular (Camila, Rodrigo, Letícia e Marcos) tem, nas contas das conexões que consentiu, ao menos 90 dias de transações: a mais antiga tem `diasAPartirDeHoje` menor ou igual a -90. O histórico tem ao menos uma entrada de salário por mês e saídas em todas as doze categorias padrão. A saída de "Outros" é uma descrição que não casa com nenhuma regra.

Os valores abaixo são os que os testes de `packages/fixtures` conferem. O restante do histórico é livre, desde que não mude esses números.

### Camila: espaço individual Norte+

Conexões, todas `ATIVA` e consentidas por ela:

| Instituição | Escopos | Conta | Tipo | Saldo | Detalhe |
|---|---|---|---|---|---|
| Banco Solário | `CONTAS,CARTOES` | Conta Solário | `CORRENTE` | R$ 2.300,00 | |
| Banco Solário | | Poupança Solário | `POUPANCA` | R$ 8.000,00 | |
| Banco Solário | | Cartão Solário | `CARTAO` | R$ 1.840,00 | Limite R$ 8.000,00. Fatura `ABERTA` de R$ 1.840,00, vencimento em hoje + 35 |
| Banco Timbira | `CONTAS,CARTOES` | Conta Timbira | `CORRENTE` | R$ 650,00 | |
| Banco Timbira | | Cartão Timbira | `CARTAO` | R$ 960,00 | Limite R$ 5.000,00. Fatura `ABERTA` de R$ 960,00, vencimento em hoje + 12 |
| Corretora Cumeeira | `INVESTIMENTOS` | Carteira Cumeeira | `INVESTIMENTO` | R$ 25.300,00 | |

A Carteira Trocado está no catálogo e não está conectada. É a instituição usada na demonstração do fluxo de conexão. O espaço de Camila não tem cenário para ela, então a conexão recebe a carga padrão da Carteira Trocado.

Compras parceladas, categoria Compras:

| Compra | Conta | Última parcela lançada | Valor da parcela | Próxima parcela |
|---|---|---|---|---|
| Notebook | Cartão Solário | 4/10 em hoje - 15 | R$ 350,00 | Entre hoje + 13 e hoje + 16 |
| Geladeira | Cartão Timbira | 2/6 em hoje - 20 | R$ 189,90 | Entre hoje + 8 e hoje + 11 |

A parcela seguinte de cada compra cai depois de hoje + 38 e fica fora da janela.

Recorrências (quatro assinaturas):

| Descrição | Conta | Valor | `diasAPartirDeHoje` |
|---|---|---|---|
| Cinelume Streaming | Cartão Solário | R$ 39,90 | 5 |
| Batuque Música | Cartão Solário | R$ 21,90 | 11 |
| Academia Vigor | Conta Solário | R$ 129,90 | 18 |
| Guarda Nuvem | Cartão Timbira | R$ 9,90 | 25 |

Envelope de Alimentação do mês corrente, limite de R$ 800,00. Transações `SAIDA` de Alimentação com `diaDoMesCorrente`:

| Dia | Conta | Valor |
|---|---|---|
| 2 | Cartão Timbira | R$ 180,00 |
| 6 | Conta Solário | R$ 150,00 |
| 11 | Cartão Timbira | R$ 142,50 |
| 17 | Conta Solário | R$ 138,50 |
| 24 | Cartão Timbira | R$ 125,00 |

Valores esperados:

| Item | Conta | Valor |
|---|---|---|
| Saldo consolidado | 2.300,00 + 8.000,00 + 650,00 + 25.300,00 | R$ 36.250,00 |
| Por instituição | Solário 10.300,00; Timbira 650,00; Cumeeira 25.300,00 | Soma R$ 36.250,00 |
| Por tipo | Corrente 2.950,00; poupança 8.000,00; investimento 25.300,00 | Soma R$ 36.250,00 |
| Comprometido em 30 dias | 960,00 + 539,90 + 201,60 | R$ 1.701,50 |
| Livre para gastar | 2.950,00 - 1.701,50 | R$ 1.248,50 |
| Consumo de Alimentação | 180,00 + 150,00 + 142,50 + 138,50 + 125,00 | R$ 736,00, percentual 92 |
| Alertas | `ENVELOPE` 70, `ENVELOPE` 90 e `FATURA` do Cartão Solário | 3 alertas |

A fatura do Cartão Solário (R$ 1.840,00) fica fora da janela e supera o livre de R$ 1.248,50, o que gera o alerta da R11 com o livre ainda positivo. A fatura do Cartão Timbira entra no comprometido e não gera alerta.

### Rodrigo e Letícia: espaço compartilhado Norte+

| Instituição | Consentiu | Escopos | Conta | Tipo | Saldo | Detalhe |
|---|---|---|---|---|---|---|
| Banco Timbira | Rodrigo | `CONTAS,CARTOES` | Conta Timbira | `CORRENTE` | R$ 3.100,00 | |
| Banco Timbira | Rodrigo | | Cartão Timbira | `CARTAO` | R$ 430,00 | Limite R$ 6.000,00. Fatura `FECHADA` de R$ 1.275,40, vencimento em hoje + 2. Fatura `ABERTA` de R$ 430,00, vencimento em hoje + 32 |
| Banco Solário | Letícia | `CONTAS` | Conta Solário | `CORRENTE` | R$ 2.450,00 | |
| Banco Solário | Letícia | | Poupança Solário | `POUPANCA` | R$ 5.000,00 | |
| Carteira Trocado | Letícia | `CONTAS` | Carteira Trocado | `CORRENTE` | R$ 320,00 | |

As três conexões estão `ATIVA`. Rodrigo não pode revogar nem renovar as de Letícia, e ela não pode revogar nem renovar a dele (R4).

Compra parcelada: Sofá, categoria Compras, no Cartão Timbira, parcela 1/3 em hoje - 15, R$ 210,00. A parcela 2 cai entre hoje + 13 e hoje + 16.

Recorrências: Fibralar Internet, R$ 109,90, `diasAPartirDeHoje` 7, na Conta Timbira; Cinelume Streaming, R$ 39,90, `diasAPartirDeHoje` 20, no Cartão Timbira.

Envelope de Mercado do mês corrente, limite de R$ 1.200,00. Transações `SAIDA` de Mercado com `diaDoMesCorrente`:

| Dia | Conta | Valor |
|---|---|---|
| 3 | Cartão Timbira | R$ 412,30 |
| 9 | Conta Solário | R$ 298,70 |
| 16 | Cartão Timbira | R$ 356,10 |
| 23 | Conta Solário | R$ 247,50 |

Valores esperados:

| Item | Conta | Valor |
|---|---|---|
| Saldo consolidado | 3.100,00 + 2.450,00 + 5.000,00 + 320,00 | R$ 10.870,00 |
| Contas correntes | 3.100,00 + 2.450,00 + 320,00 | R$ 5.870,00 |
| Comprometido em 30 dias | 1.275,40 + 210,00 + (109,90 + 39,90) | R$ 1.635,20 |
| Livre para gastar | 5.870,00 - 1.635,20 | R$ 4.234,80 |
| Consumo de Mercado | 412,30 + 298,70 + 356,10 + 247,50 | R$ 1.314,60, percentual 109 |
| Alertas | `ENVELOPE` 70, 90 e 100, e `VENCIMENTO` da fatura fechada | 4 alertas |

A fatura `ABERTA` de R$ 430,00 fica fora da janela e é menor que o livre de R$ 4.234,80, então não gera alerta de fatura.

### Marcos: espaço individual Free

| Instituição | Escopos | Conta | Tipo | Saldo | Detalhe |
|---|---|---|---|---|---|
| Banco Solário | `CONTAS,CARTOES` | Conta Solário | `CORRENTE` | R$ 1.250,00 | |
| Banco Solário | | Cartão Solário | `CARTAO` | R$ 1.489,90 | Limite R$ 3.000,00. Fatura `ABERTA` de R$ 1.489,90, vencimento em hoje + 9 |
| Carteira Trocado | `CONTAS` | Carteira Trocado | `CORRENTE` | R$ 180,30 | `expira_em` em hoje + 5 |

As duas conexões estão `ATIVA`. A tentativa de conectar uma terceira instituição responde 403 `LIMITE_PLANO` (R2). A conexão da Carteira Trocado mostra o aviso de expiração, porque faltam menos de 15 dias.

Compra parcelada: Celular, categoria Compras, no Cartão Solário, parcela 3/6 em hoje - 15, R$ 290,40. Recorrências: Academia Vigor, R$ 119,90, `diasAPartirDeHoje` 6, na Conta Solário; Fibralar Internet, R$ 99,90, `diasAPartirDeHoje` 16, na Conta Solário. Marcos não tem envelope.

Valores esperados:

| Item | Conta | Valor |
|---|---|---|
| Saldo consolidado | 1.250,00 + 180,30 | R$ 1.430,30 |
| Comprometido em 30 dias | 1.489,90 + 290,40 + (119,90 + 99,90) | R$ 2.000,10 |
| Livre para gastar | 1.430,30 - 2.000,10 | -R$ 569,80 |
| Alertas | `FATURA` do Cartão Solário | 1 alerta |

### Admin

Admin Norte tem papel `ADMIN`, não participa de espaço e não tem conexão. É o único administrador e só existe pela carga inicial.

## Pontos em aberto

Nenhum trava a implementação.

1. Regra de categorização para "Outros". O prompt pede ao menos uma regra para cada categoria padrão, e "Outros" está na lista das categorias padrão, mas também é a categoria de quem não casa com regra nenhuma. Falta dizer se "Outros" precisa de regra própria. Os cenários não dependem disso.
2. Conteúdo da carga padrão de cada instituição. O prompt define que ela tem contas, transações e faturas e deixa os valores para quem monta a carga. Não há valor esperado para ela; os testes conferem só o formato, as datas relativas e a unicidade de `idExterno`.
3. Status da fatura ao longo do tempo. Não há regra para uma fatura passar de `ABERTA` para `FECHADA` ou `PAGA` depois da importação. No modo completo os dados envelhecem e o README manda rodar `npm run db:reset`.
