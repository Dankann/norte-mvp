import type { ConsultaPaginada, DataHora } from './comum.js';
import type { TipoAlerta } from './enums.js';

/** Item de `GET /alertas` e resposta de `PATCH /alertas/{id}`. */
export interface AlertaResposta {
  id: string;
  tipo: TipoAlerta;
  chave: string;
  mensagem: string;
  lido: boolean;
  criadoEm: DataHora;
}

export type ConsultaAlertas = ConsultaPaginada;

/** `PATCH /alertas/{id}` */
export interface MarcarAlertaRequisicao {
  lido: boolean;
}
