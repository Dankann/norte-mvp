import { calcularComprometido } from './comprometido.js';
import type { TipoAlerta } from './contratos/enums.js';
import {
  calcularDiferencaEmDias,
  criarJanela,
  estaNaJanela,
  type Data,
  type Mes,
} from './datas.js';
import { formatarMesPorExtenso, formatarReais } from './dinheiro.js';
import type { EnvelopeEntrada, EstadoFinanceiro, FaturaEntrada } from './entradas.js';
import { calcularConsumoEnvelope, listarFaixasAtingidas, type FaixaEnvelope } from './envelopes.js';
import { calcularLivreParaGastar, DIAS_PAINEL } from './livre-para-gastar.js';

/** R14: fatura `FECHADA` que vence de hoje até daqui a 3 dias. */
export const DIAS_ALERTA_VENCIMENTO = 3;

/** Alerta a gravar por upsert em `(espaco_id, chave)`. O upsert atualiza só a mensagem. */
export interface AlertaCalculado {
  tipo: TipoAlerta;
  chave: string;
  mensagem: string;
}

export interface EstadoAlertas extends EstadoFinanceiro {
  envelopes: EnvelopeEntrada[];
}

export function montarChaveAlertaEnvelope(
  envelopeId: string,
  mes: Mes,
  faixa: FaixaEnvelope,
): string {
  return `ENVELOPE:${envelopeId}:${mes}:${faixa}`;
}

/** Começo comum das chaves de todas as faixas e meses de um envelope. Apagar o envelope leva todas. */
export function montarPrefixoChaveAlertaEnvelope(envelopeId: string): string {
  return `ENVELOPE:${envelopeId}:`;
}

export function montarChaveAlertaFatura(faturaId: string): string {
  return `FATURA:${faturaId}`;
}

export function montarChaveAlertaVencimento(faturaId: string): string {
  return `VENCIMENTO:${faturaId}`;
}

/** Chaves dos alertas `FATURA` e `VENCIMENTO` que saem junto com as faturas apagadas (R5). */
export function listarChavesAlertaDasFaturas(faturaIds: readonly string[]): string[] {
  return faturaIds.flatMap((id) => [montarChaveAlertaFatura(id), montarChaveAlertaVencimento(id)]);
}

export function montarMensagemAlertaEnvelope(
  faixa: FaixaEnvelope,
  categoria: string,
  mes: Mes,
): string {
  return `Você usou ${faixa}% do envelope de ${categoria} em ${formatarMesPorExtenso(mes)}.`;
}

export function montarMensagemAlertaFatura(apelidoConta: string, valorCentavos: number): string {
  return `A fatura do ${apelidoConta} está em ${formatarReais(valorCentavos)}, acima do seu livre para gastar.`;
}

export function montarMensagemAlertaVencimento(
  apelidoConta: string,
  valorCentavos: number,
  dias: number,
): string {
  const prazo = dias === 0 ? 'vence hoje' : `vence em ${dias} ${dias === 1 ? 'dia' : 'dias'}`;
  return `A fatura do ${apelidoConta}, de ${formatarReais(valorCentavos)}, ${prazo}.`;
}

/** R10: um alerta por faixa atingida, de cada envelope, no mês do envelope. */
export function calcularAlertasEnvelope(
  envelopes: readonly EnvelopeEntrada[],
  transacoes: EstadoFinanceiro['transacoes'],
): AlertaCalculado[] {
  return envelopes.flatMap((envelope) => {
    const consumo = calcularConsumoEnvelope(transacoes, envelope.categoriaId, envelope.mes);
    return listarFaixasAtingidas(consumo, envelope.limiteCentavos).map((faixa) => ({
      tipo: 'ENVELOPE' as const,
      chave: montarChaveAlertaEnvelope(envelope.id, envelope.mes, faixa),
      mensagem: montarMensagemAlertaEnvelope(faixa, envelope.categoria, envelope.mes),
    }));
  });
}

/**
 * R11: para cada fatura `ABERTA`, o livre sem ela é o próprio livre quando ela vence fora da janela
 * de 30 dias, e o livre mais o valor dela quando vence dentro. Alerta se a fatura passar disso.
 */
export function calcularAlertasFatura(
  faturas: readonly FaturaEntrada[],
  livreParaGastarCentavos: number,
  hoje: Data,
): AlertaCalculado[] {
  const janela = criarJanela(hoje, DIAS_PAINEL);
  return faturas
    .filter((fatura) => fatura.status === 'ABERTA')
    .filter((fatura) => {
      const livreSemFatura = estaNaJanela(fatura.vencimento, janela)
        ? livreParaGastarCentavos + fatura.valorParcialCentavos
        : livreParaGastarCentavos;
      return fatura.valorParcialCentavos > livreSemFatura;
    })
    .map((fatura) => ({
      tipo: 'FATURA' as const,
      chave: montarChaveAlertaFatura(fatura.id),
      mensagem: montarMensagemAlertaFatura(fatura.apelidoConta, fatura.valorParcialCentavos),
    }));
}

/** R14: fatura `FECHADA` com `vencimento - hoje` de 0 a 3 dias. */
export function calcularAlertasVencimento(
  faturas: readonly FaturaEntrada[],
  hoje: Data,
): AlertaCalculado[] {
  return faturas.flatMap((fatura) => {
    const dias = calcularDiferencaEmDias(hoje, fatura.vencimento);
    if (fatura.status !== 'FECHADA' || dias < 0 || dias > DIAS_ALERTA_VENCIMENTO) {
      return [];
    }
    return [
      {
        tipo: 'VENCIMENTO' as const,
        chave: montarChaveAlertaVencimento(fatura.id),
        mensagem: montarMensagemAlertaVencimento(
          fatura.apelidoConta,
          fatura.valorParcialCentavos,
          dias,
        ),
      },
    ];
  });
}

/**
 * Todos os alertas que a condição atual do espaço pede. O chamador grava por upsert e nunca apaga:
 * um alerta que deixou de valer continua na central.
 */
export function calcularAlertas(estado: EstadoAlertas, hoje: Data): AlertaCalculado[] {
  const comprometido30 = calcularComprometido(estado, hoje, DIAS_PAINEL).totalCentavos;
  const livre = calcularLivreParaGastar(estado.contas, comprometido30);
  return [
    ...calcularAlertasEnvelope(estado.envelopes, estado.transacoes),
    ...calcularAlertasFatura(estado.faturas, livre, hoje),
    ...calcularAlertasVencimento(estado.faturas, hoje),
  ];
}
