import type {
  Escopo,
  PapelEspaco,
  Plano,
  StatusConexao,
  TipoAlerta,
  TipoConta,
  TipoInstituicao,
} from '@norte/domain';

export const ROTULO_PLANO: Readonly<Record<Plano, string>> = {
  FREE: 'Free',
  NORTE_PLUS: 'Norte+',
};

export const ROTULO_PAPEL_ESPACO: Readonly<Record<PapelEspaco, string>> = {
  TITULAR: 'Titular',
  SEGUNDO_TITULAR: 'Segundo titular',
};

export const ROTULO_ESCOPO: Readonly<Record<Escopo, string>> = {
  CONTAS: 'Contas',
  CARTOES: 'Cartões',
  INVESTIMENTOS: 'Investimentos',
};

export const ROTULO_TIPO_INSTITUICAO: Readonly<Record<TipoInstituicao, string>> = {
  BANCO: 'Banco',
  CARTEIRA: 'Carteira',
  CORRETORA: 'Corretora',
};

export const ROTULO_TIPO_CONTA: Readonly<Record<TipoConta, string>> = {
  CORRENTE: 'Conta corrente',
  POUPANCA: 'Poupança',
  CARTAO: 'Cartão',
  INVESTIMENTO: 'Investimento',
};

export const ROTULO_STATUS_CONEXAO: Readonly<Record<StatusConexao, string>> = {
  ATIVA: 'Ativa',
  EXPIRADA: 'Expirada',
  REVOGADA: 'Revogada',
};

export const ROTULO_TIPO_ALERTA: Readonly<Record<TipoAlerta, string>> = {
  ENVELOPE: 'Envelope',
  FATURA: 'Fatura',
  VENCIMENTO: 'Vencimento',
};
