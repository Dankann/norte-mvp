import type { Mes } from '../datas.js';
import type { ConsultaPaginada, DataHora } from './comum.js';
import type { ConexaoResposta } from './conexoes.js';
import type { ContaResposta } from './contas.js';
import type { AcaoAuditoria, FormatoExportacao } from './enums.js';
import type { TransacaoResposta } from './transacoes.js';

/** Item de `GET /privacidade/auditoria`. `usuarioId` fica nulo depois da exclusão da conta (R15). */
export interface RegistroAuditoriaResposta {
  id: string;
  espacoId: string | null;
  usuarioId: string | null;
  usuario: string | null;
  acao: AcaoAuditoria;
  detalhe: string | null;
  criadoEm: DataHora;
}

export type ConsultaAuditoria = ConsultaPaginada;

/** Parâmetros de `GET /privacidade/exportacao`. */
export interface ConsultaExportacao {
  formato: FormatoExportacao;
}

export interface EnvelopeExportado {
  id: string;
  categoriaId: string;
  categoria: string;
  mes: Mes;
  limiteCentavos: number;
}

/** `GET /privacidade/exportacao?formato=json`. Com `formato=csv` a resposta é texto (`gerarCsvTransacoes`). */
export interface ExportacaoResposta {
  contas: ContaResposta[];
  transacoes: TransacaoResposta[];
  envelopes: EnvelopeExportado[];
  consentimentos: ConexaoResposta[];
}
