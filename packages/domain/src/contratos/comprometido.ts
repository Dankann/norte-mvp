import type { Data } from '../datas.js';

/** Parâmetros de `GET /comprometido`. `dias` vai de 1 a 90, com padrão 30. */
export interface ConsultaComprometido {
  dias?: number;
}

export interface ItemComprometido {
  descricao: string;
  data: Data;
  valorCentavos: number;
  contaId: string;
}

/** `GET /comprometido` */
export interface ComprometidoResposta {
  dias: number;
  totalCentavos: number;
  faturas: ItemComprometido[];
  parcelas: ItemComprometido[];
  recorrencias: ItemComprometido[];
}
