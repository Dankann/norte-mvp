import type { TipoConta } from './enums.js';

/** Item de `GET /contas`. Em conta `CARTAO`, `saldoCentavos` é o valor da fatura aberta. */
export interface ContaResposta {
  id: string;
  conexaoId: string;
  instituicaoId: string;
  instituicao: string;
  tipo: TipoConta;
  apelido: string;
  saldoCentavos: number;
  limiteCentavos: number | null;
  diaFechamento: number | null;
  diaVencimento: number | null;
}

export interface SaldoPorInstituicao {
  instituicaoId: string;
  nome: string;
  saldoCentavos: number;
}

export interface SaldoPorTipo {
  tipo: Exclude<TipoConta, 'CARTAO'>;
  saldoCentavos: number;
}

export interface CartaoResumo {
  contaId: string;
  apelido: string;
  faturaAbertaCentavos: number;
  limiteCentavos: number | null;
}

/** `GET /resumo` */
export interface ResumoResposta {
  saldoConsolidadoCentavos: number;
  porInstituicao: SaldoPorInstituicao[];
  porTipo: SaldoPorTipo[];
  cartoes: CartaoResumo[];
  comprometido30Centavos: number;
  livreParaGastarCentavos: number;
  conexoesDesatualizadas: number;
}
