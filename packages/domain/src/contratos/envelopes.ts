import type { Mes } from '../datas.js';

/** Parâmetros de `GET /envelopes`. `mes` tem padrão no mês corrente. */
export interface ConsultaEnvelopes {
  mes?: Mes;
}

/** Item de `GET /envelopes` e resposta de criar e alterar envelope. */
export interface EnvelopeResposta {
  id: string;
  categoriaId: string;
  categoria: string;
  mes: Mes;
  limiteCentavos: number;
  consumoCentavos: number;
  percentual: number;
}

/** `POST /envelopes` */
export interface CriarEnvelopeRequisicao {
  categoriaId: string;
  mes: Mes;
  limiteCentavos: number;
}

/** `PATCH /envelopes/{id}` */
export interface AlterarEnvelopeRequisicao {
  limiteCentavos: number;
}
