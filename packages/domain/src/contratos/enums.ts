// Valores iguais aos enums do banco (norte.dbml). As listas servem também para validação.

export const PAPEIS_SISTEMA = ['USUARIO', 'ADMIN'] as const;
export type PapelSistema = (typeof PAPEIS_SISTEMA)[number];

export const STATUS_USUARIO = ['ATIVO', 'BLOQUEADO'] as const;
export type StatusUsuario = (typeof STATUS_USUARIO)[number];

export const PLANOS = ['FREE', 'NORTE_PLUS'] as const;
export type Plano = (typeof PLANOS)[number];

export const PAPEIS_ESPACO = ['TITULAR', 'SEGUNDO_TITULAR'] as const;
export type PapelEspaco = (typeof PAPEIS_ESPACO)[number];

export const STATUS_CONVITE = ['PENDENTE', 'ACEITO', 'EXPIRADO'] as const;
export type StatusConvite = (typeof STATUS_CONVITE)[number];

export const TIPOS_INSTITUICAO = ['BANCO', 'CARTEIRA', 'CORRETORA'] as const;
export type TipoInstituicao = (typeof TIPOS_INSTITUICAO)[number];

export const STATUS_CONEXAO = ['ATIVA', 'REVOGADA', 'EXPIRADA'] as const;
export type StatusConexao = (typeof STATUS_CONEXAO)[number];

/** Na ordem em que `conexao.escopos` é gravado. */
export const ESCOPOS = ['CONTAS', 'CARTOES', 'INVESTIMENTOS'] as const;
export type Escopo = (typeof ESCOPOS)[number];

export const TIPOS_CONTA = ['CORRENTE', 'POUPANCA', 'CARTAO', 'INVESTIMENTO'] as const;
export type TipoConta = (typeof TIPOS_CONTA)[number];

export const TIPOS_TRANSACAO = ['ENTRADA', 'SAIDA'] as const;
export type TipoTransacao = (typeof TIPOS_TRANSACAO)[number];

export const STATUS_FATURA = ['ABERTA', 'FECHADA', 'PAGA'] as const;
export type StatusFatura = (typeof STATUS_FATURA)[number];

export const TIPOS_ALERTA = ['FATURA', 'ENVELOPE', 'VENCIMENTO'] as const;
export type TipoAlerta = (typeof TIPOS_ALERTA)[number];

/** `registro_auditoria.acao` é varchar no banco; estes são os valores da R12. */
export const ACOES_AUDITORIA = [
  'CONEXAO_CRIADA',
  'CONEXAO_SINCRONIZADA',
  'CONEXAO_RENOVADA',
  'CONEXAO_REVOGADA',
  'DADOS_EXPORTADOS',
  'CONVITE_CRIADO',
  'CONVITE_ACEITO',
  'MEMBRO_REMOVIDO',
  'CONTA_EXCLUIDA',
] as const;
export type AcaoAuditoria = (typeof ACOES_AUDITORIA)[number];

export const PRAZOS_MESES = [3, 6, 12] as const;
export type PrazoMeses = (typeof PRAZOS_MESES)[number];

export const FORMATOS_EXPORTACAO = ['json', 'csv'] as const;
export type FormatoExportacao = (typeof FORMATOS_EXPORTACAO)[number];
