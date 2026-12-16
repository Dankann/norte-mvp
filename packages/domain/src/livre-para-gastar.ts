import { calcularComprometido } from './comprometido.js';
import type {
  CartaoResumo,
  ResumoResposta,
  SaldoPorInstituicao,
  SaldoPorTipo,
} from './contratos/contas.js';
import type { TipoConta } from './contratos/enums.js';
import type { Data } from './datas.js';
import type { ConexaoEntrada, ContaEntrada, EstadoFinanceiro } from './entradas.js';
import { compararTextos } from './ordenacao.js';

/** O painel usa sempre a janela de 30 dias. */
export const DIAS_PAINEL = 30;

/** Tipos somados no saldo consolidado, na ordem em que `porTipo` sai. Cartão fica à parte. */
export const TIPOS_CONTA_CONSOLIDADO = [
  'CORRENTE',
  'POUPANCA',
  'INVESTIMENTO',
] as const satisfies readonly TipoConta[];

type TipoConsolidado = (typeof TIPOS_CONTA_CONSOLIDADO)[number];

type ContaSaldo = Pick<ContaEntrada, 'tipo' | 'saldoCentavos'>;

function entraNoConsolidado<T extends ContaSaldo>(
  conta: T,
): conta is T & { tipo: TipoConsolidado } {
  return (TIPOS_CONTA_CONSOLIDADO as readonly TipoConta[]).includes(conta.tipo);
}

function somarSaldos(contas: ContaSaldo[]): number {
  return contas.reduce((soma, conta) => soma + conta.saldoCentavos, 0);
}

export function somarSaldoCorrente(contas: ContaSaldo[]): number {
  return somarSaldos(contas.filter((conta) => conta.tipo === 'CORRENTE'));
}

/** R9: contas `CORRENTE`, `POUPANCA` e `INVESTIMENTO`. */
export function calcularSaldoConsolidado(contas: ContaSaldo[]): number {
  return somarSaldos(contas.filter(entraNoConsolidado));
}

/** R9: saldo das contas `CORRENTE` menos o comprometido em 30 dias. Pode ser negativo. */
export function calcularLivreParaGastar(
  contas: ContaSaldo[],
  comprometido30Centavos: number,
): number {
  return somarSaldoCorrente(contas) - comprometido30Centavos;
}

/** Só instituições com conta que entra no consolidado, por nome. */
export function agruparSaldoPorInstituicao(contas: ContaEntrada[]): SaldoPorInstituicao[] {
  const grupos = new Map<string, SaldoPorInstituicao>();
  for (const conta of contas.filter(entraNoConsolidado)) {
    const grupo = grupos.get(conta.instituicaoId) ?? {
      instituicaoId: conta.instituicaoId,
      nome: conta.instituicao,
      saldoCentavos: 0,
    };
    grupo.saldoCentavos += conta.saldoCentavos;
    grupos.set(conta.instituicaoId, grupo);
  }
  return [...grupos.values()].sort((a, b) => compararTextos(a.nome, b.nome));
}

/** Só os tipos que têm conta, na ordem de `TIPOS_CONTA_CONSOLIDADO`. */
export function agruparSaldoPorTipo(contas: ContaSaldo[]): SaldoPorTipo[] {
  const consolidadas = contas.filter(entraNoConsolidado);
  return TIPOS_CONTA_CONSOLIDADO.filter((tipo) =>
    consolidadas.some((conta) => conta.tipo === tipo),
  ).map((tipo) => ({
    tipo,
    saldoCentavos: somarSaldos(consolidadas.filter((conta) => conta.tipo === tipo)),
  }));
}

/** Em conta `CARTAO`, o saldo é a fatura aberta. Ordem por apelido. */
export function listarCartoes(contas: ContaEntrada[]): CartaoResumo[] {
  return contas
    .filter((conta) => conta.tipo === 'CARTAO')
    .map((conta) => ({
      contaId: conta.id,
      apelido: conta.apelido,
      faturaAbertaCentavos: conta.saldoCentavos,
      limiteCentavos: conta.limiteCentavos,
    }))
    .sort((a, b) => compararTextos(a.apelido, b.apelido));
}

export function contarConexoesDesatualizadas(conexoes: Pick<ConexaoEntrada, 'status'>[]): number {
  return conexoes.filter((conexao) => conexao.status === 'EXPIRADA').length;
}

/** Monta a resposta de `GET /resumo`. */
export function calcularResumo(
  estado: EstadoFinanceiro,
  conexoes: Pick<ConexaoEntrada, 'status'>[],
  hoje: Data,
): ResumoResposta {
  const comprometido30Centavos = calcularComprometido(estado, hoje, DIAS_PAINEL).totalCentavos;
  return {
    saldoConsolidadoCentavos: calcularSaldoConsolidado(estado.contas),
    porInstituicao: agruparSaldoPorInstituicao(estado.contas),
    porTipo: agruparSaldoPorTipo(estado.contas),
    cartoes: listarCartoes(estado.contas),
    comprometido30Centavos,
    livreParaGastarCentavos: calcularLivreParaGastar(estado.contas, comprometido30Centavos),
    conexoesDesatualizadas: contarConexoesDesatualizadas(conexoes),
  };
}
