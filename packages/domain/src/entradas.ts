// Entradas mínimas das funções de cálculo, em centavos e datas-texto. Não dependem do Prisma:
// a API monta estes objetos a partir dos repositories, e o MSW a partir do estado em memória.
import type { Data, Mes } from './datas.js';
import type { StatusConexao, StatusFatura, TipoConta, TipoTransacao } from './contratos/enums.js';

export interface ContaEntrada {
  id: string;
  tipo: TipoConta;
  apelido: string;
  saldoCentavos: number;
  limiteCentavos: number | null;
  instituicaoId: string;
  instituicao: string;
}

export interface FaturaEntrada {
  id: string;
  contaId: string;
  /** Apelido do cartão, usado nas descrições e nos textos dos alertas. */
  apelidoConta: string;
  vencimento: Data;
  valorParcialCentavos: number;
  status: StatusFatura;
}

export interface TransacaoEntrada {
  id: string;
  contaId: string;
  categoriaId: string | null;
  data: Data;
  descricao: string;
  valorCentavos: number;
  tipo: TipoTransacao;
  parcelaAtual: number | null;
  parcelasTotal: number | null;
  compraId: string | null;
}

export interface RecorrenciaEntrada {
  id: string;
  contaId: string;
  descricao: string;
  valorEstimadoCentavos: number;
  diaPrevisto: number;
}

export interface EnvelopeEntrada {
  id: string;
  categoriaId: string;
  /** Nome da categoria. */
  categoria: string;
  mes: Mes;
  limiteCentavos: number;
}

export interface ConexaoEntrada {
  id: string;
  instituicaoId: string;
  usuarioId: string;
  status: StatusConexao;
  expiraEm: string;
}

/** O que o cálculo de comprometido, resumo e alertas precisa de um espaço. */
export interface EstadoFinanceiro {
  contas: ContaEntrada[];
  faturas: FaturaEntrada[];
  transacoes: TransacaoEntrada[];
  recorrencias: RecorrenciaEntrada[];
}
