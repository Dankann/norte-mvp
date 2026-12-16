import type { DataHora } from './comum.js';
import type { Escopo, PrazoMeses, StatusConexao, TipoInstituicao } from './enums.js';

/** Item de `GET /conexoes` e resposta de criar, sincronizar e renovar. */
export interface ConexaoResposta {
  id: string;
  instituicaoId: string;
  instituicao: string;
  tipoInstituicao: TipoInstituicao;
  /** Quem consentiu: só essa pessoa revoga e renova (R4). */
  usuarioId: string;
  usuario: string;
  escopos: Escopo[];
  status: StatusConexao;
  consentidoEm: DataHora;
  expiraEm: DataHora;
  ultimaSincEm: DataHora | null;
}

/** `POST /conexoes` */
export interface CriarConexaoRequisicao {
  instituicaoId: string;
  escopos: Escopo[];
  prazoMeses: PrazoMeses;
}

/** `POST /conexoes/{id}/renovar` */
export interface RenovarConexaoRequisicao {
  prazoMeses: PrazoMeses;
}
