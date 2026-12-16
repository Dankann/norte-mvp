import type { ComprometidoResposta, ItemComprometido } from './contratos/comprometido.js';
import type { DetalheErro } from './contratos/erros.js';
import {
  criarJanela,
  estaNaJanela,
  listarOcorrenciasDoDia,
  somarMeses,
  type Data,
  type Janela,
} from './datas.js';
import type {
  EstadoFinanceiro,
  FaturaEntrada,
  RecorrenciaEntrada,
  TransacaoEntrada,
} from './entradas.js';

export const DIAS_PADRAO_COMPROMETIDO = 30;
export const DIAS_MINIMO_COMPROMETIDO = 1;
export const DIAS_MAXIMO_COMPROMETIDO = 90;

export interface ParcelaProjetada {
  transacaoId: string;
  contaId: string;
  descricao: string;
  numero: number;
  parcelasTotal: number;
  data: Data;
  valorCentavos: number;
}

type TransacaoParcelada = Pick<
  TransacaoEntrada,
  | 'id'
  | 'contaId'
  | 'compraId'
  | 'data'
  | 'descricao'
  | 'valorCentavos'
  | 'parcelaAtual'
  | 'parcelasTotal'
>;

/** Valida o parâmetro `dias` de `GET /comprometido`: inteiro de 1 a 90. */
export function validarDiasComprometido(dias: number): DetalheErro[] {
  if (
    !Number.isInteger(dias) ||
    dias < DIAS_MINIMO_COMPROMETIDO ||
    dias > DIAS_MAXIMO_COMPROMETIDO
  ) {
    return [
      {
        campo: 'dias',
        mensagem: `dias deve ser um número inteiro de ${DIAS_MINIMO_COMPROMETIDO} a ${DIAS_MAXIMO_COMPROMETIDO}.`,
      },
    ];
  }
  return [];
}

function compararItens(a: ItemComprometido, b: ItemComprometido): number {
  return a.data.localeCompare(b.data) || a.descricao.localeCompare(b.descricao, 'pt-BR');
}

export function montarDescricaoFatura(apelidoConta: string): string {
  return `Fatura do ${apelidoConta}`;
}

export function montarDescricaoParcela(descricao: string, numero: number, total: number): string {
  return `${descricao} (${numero}/${total})`;
}

/** Faturas `ABERTA` ou `FECHADA` com vencimento na janela, pelo valor parcial. `PAGA` não entra. */
export function listarFaturasComprometidas(
  faturas: FaturaEntrada[],
  janela: Janela,
): ItemComprometido[] {
  return faturas
    .filter((fatura) => fatura.status !== 'PAGA' && estaNaJanela(fatura.vencimento, janela))
    .map((fatura) => ({
      descricao: montarDescricaoFatura(fatura.apelidoConta),
      data: fatura.vencimento,
      valorCentavos: fatura.valorParcialCentavos,
      contaId: fatura.contaId,
    }))
    .sort(compararItens);
}

/**
 * Parcelas ainda não lançadas de todas as compras. Só a transação de maior `parcelaAtual` de cada
 * compra projeta, e a parcela k cai na data dela mais k meses. Sem `compraId`, a transação é uma
 * compra própria.
 */
export function projetarParcelasFuturas(transacoes: TransacaoParcelada[]): ParcelaProjetada[] {
  const ultimaPorCompra = new Map<string, TransacaoParcelada>();
  for (const transacao of transacoes) {
    if (transacao.parcelaAtual === null || transacao.parcelasTotal === null) {
      continue;
    }
    const chave = transacao.compraId ?? `transacao:${transacao.id}`;
    const atual = ultimaPorCompra.get(chave);
    if (!atual || (atual.parcelaAtual ?? 0) < transacao.parcelaAtual) {
      ultimaPorCompra.set(chave, transacao);
    }
  }

  const parcelas: ParcelaProjetada[] = [];
  for (const transacao of ultimaPorCompra.values()) {
    const atual = transacao.parcelaAtual ?? 0;
    const total = transacao.parcelasTotal ?? 0;
    for (let k = 1; k <= total - atual; k += 1) {
      parcelas.push({
        transacaoId: transacao.id,
        contaId: transacao.contaId,
        descricao: transacao.descricao,
        numero: atual + k,
        parcelasTotal: total,
        data: somarMeses(transacao.data, k),
        valorCentavos: transacao.valorCentavos,
      });
    }
  }
  return parcelas;
}

export function listarParcelasComprometidas(
  transacoes: TransacaoParcelada[],
  janela: Janela,
): ItemComprometido[] {
  return projetarParcelasFuturas(transacoes)
    .filter((parcela) => estaNaJanela(parcela.data, janela))
    .map((parcela) => ({
      descricao: montarDescricaoParcela(parcela.descricao, parcela.numero, parcela.parcelasTotal),
      data: parcela.data,
      valorCentavos: parcela.valorCentavos,
      contaId: parcela.contaId,
    }))
    .sort(compararItens);
}

/** Uma linha por ocorrência do `diaPrevisto` na janela, que pode ser mais de uma. */
export function listarRecorrenciasComprometidas(
  recorrencias: RecorrenciaEntrada[],
  janela: Janela,
): ItemComprometido[] {
  return recorrencias
    .flatMap((recorrencia) =>
      listarOcorrenciasDoDia(recorrencia.diaPrevisto, janela).map((data) => ({
        descricao: recorrencia.descricao,
        data,
        valorCentavos: recorrencia.valorEstimadoCentavos,
        contaId: recorrencia.contaId,
      })),
    )
    .sort(compararItens);
}

function somarItens(itens: ItemComprometido[]): number {
  return itens.reduce((soma, item) => soma + item.valorCentavos, 0);
}

/** R8: faturas + parcelas futuras + recorrências na janela de hoje até hoje + `dias`, sem deduplicação. */
export function calcularComprometido(
  estado: Pick<EstadoFinanceiro, 'faturas' | 'transacoes' | 'recorrencias'>,
  hoje: Data,
  dias: number = DIAS_PADRAO_COMPROMETIDO,
): ComprometidoResposta {
  const janela = criarJanela(hoje, dias);
  const faturas = listarFaturasComprometidas(estado.faturas, janela);
  const parcelas = listarParcelasComprometidas(estado.transacoes, janela);
  const recorrencias = listarRecorrenciasComprometidas(estado.recorrencias, janela);
  return {
    dias,
    totalCentavos: somarItens(faturas) + somarItens(parcelas) + somarItens(recorrencias),
    faturas,
    parcelas,
    recorrencias,
  };
}
