import type { TransacaoResposta } from './contratos/transacoes.js';
import { converterCentavosEmDecimal } from './dinheiro.js';

export const TIPO_CONTEUDO_CSV = 'text/csv; charset=utf-8';

const CABECALHO_CSV = ['data', 'descricao', 'tipo', 'valor', 'categoria', 'conta', 'instituicao'];

function escaparCampoCsv(valor: string): string {
  return /[",\r\n]/.test(valor) ? `"${valor.replace(/"/g, '""')}"` : valor;
}

/**
 * `GET /privacidade/exportacao?formato=csv`: uma transação por linha, na ordem recebida, com valor
 * decimal positivo ("1840.00") e o sentido na coluna `tipo`. Separador vírgula, linhas em CRLF.
 */
export function gerarCsvTransacoes(transacoes: readonly TransacaoResposta[]): string {
  const linhas = transacoes.map((transacao) => [
    transacao.data,
    transacao.descricao,
    transacao.tipo,
    converterCentavosEmDecimal(transacao.valorCentavos),
    transacao.categoria ?? '',
    transacao.conta,
    transacao.instituicao,
  ]);
  return [CABECALHO_CSV, ...linhas]
    .map((campos) => campos.map(escaparCampoCsv).join(','))
    .join('\r\n');
}
