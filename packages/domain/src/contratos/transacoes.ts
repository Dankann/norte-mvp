import type { Data } from '../datas.js';
import type { ConsultaPaginada } from './comum.js';
import type { TipoTransacao } from './enums.js';

/** Item de `GET /transacoes` e resposta de `PATCH /transacoes/{id}`. */
export interface TransacaoResposta {
  id: string;
  contaId: string;
  conta: string;
  instituicaoId: string;
  instituicao: string;
  categoriaId: string | null;
  categoria: string | null;
  faturaId: string | null;
  compraId: string | null;
  idExterno: string;
  data: Data;
  descricao: string;
  valorCentavos: number;
  tipo: TipoTransacao;
  parcelaAtual: number | null;
  parcelasTotal: number | null;
  categoriaManual: boolean;
}

/** Parâmetros de `GET /transacoes`. `conta` e `categoria` são ids; `de` e `ate` são inclusivos. */
export interface ConsultaTransacoes extends ConsultaPaginada {
  conta?: string;
  categoria?: string;
  de?: Data;
  ate?: Data;
  q?: string;
}

/** `PATCH /transacoes/{id}` */
export interface ReclassificarTransacaoRequisicao {
  categoriaId: string;
}
