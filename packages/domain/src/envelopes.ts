import type { EnvelopeResposta } from './contratos/envelopes.js';
import { obterMes, type Mes } from './datas.js';
import type { EnvelopeEntrada, TransacaoEntrada } from './entradas.js';

export const FAIXAS_ENVELOPE = [70, 90, 100] as const;
export type FaixaEnvelope = (typeof FAIXAS_ENVELOPE)[number];

type TransacaoConsumo = Pick<TransacaoEntrada, 'categoriaId' | 'tipo' | 'data' | 'valorCentavos'>;

/** R10: soma das `SAIDA` da categoria com data no mês, em todas as contas do espaço. */
export function calcularConsumoEnvelope(
  transacoes: readonly TransacaoConsumo[],
  categoriaId: string,
  mes: Mes,
): number {
  return transacoes
    .filter(
      (transacao) =>
        transacao.tipo === 'SAIDA' &&
        transacao.categoriaId === categoriaId &&
        obterMes(transacao.data) === mes,
    )
    .reduce((soma, transacao) => soma + transacao.valorCentavos, 0);
}

/** `floor(consumo * 100 / limite)` em aritmética inteira. Pode passar de 100. */
export function calcularPercentualEnvelope(
  consumoCentavos: number,
  limiteCentavos: number,
): number {
  const numerador = consumoCentavos * 100;
  return (numerador - (numerador % limiteCentavos)) / limiteCentavos;
}

/** A faixa f está atingida quando `consumo * 100 >= limite * f`. */
export function verificarFaixaAtingida(
  consumoCentavos: number,
  limiteCentavos: number,
  faixa: FaixaEnvelope,
): boolean {
  return consumoCentavos * 100 >= limiteCentavos * faixa;
}

export function listarFaixasAtingidas(
  consumoCentavos: number,
  limiteCentavos: number,
): FaixaEnvelope[] {
  return FAIXAS_ENVELOPE.filter((faixa) =>
    verificarFaixaAtingida(consumoCentavos, limiteCentavos, faixa),
  );
}

/**
 * Maior faixa atingida a partir do `percentual` já devolvido pela API, para a tela escolher a cor
 * sem refazer o consumo. Equivale à comparação em centavos porque o percentual é truncado.
 */
export function obterMaiorFaixaPorPercentual(percentual: number): FaixaEnvelope | null {
  return [...FAIXAS_ENVELOPE].reverse().find((faixa) => percentual >= faixa) ?? null;
}

export function montarEnvelopeResposta(
  envelope: EnvelopeEntrada,
  transacoes: readonly TransacaoConsumo[],
): EnvelopeResposta {
  const consumoCentavos = calcularConsumoEnvelope(transacoes, envelope.categoriaId, envelope.mes);
  return {
    id: envelope.id,
    categoriaId: envelope.categoriaId,
    categoria: envelope.categoria,
    mes: envelope.mes,
    limiteCentavos: envelope.limiteCentavos,
    consumoCentavos,
    percentual: calcularPercentualEnvelope(consumoCentavos, envelope.limiteCentavos),
  };
}
