import { validarMes, type Mes } from './datas.js';

const PADRAO_DECIMAL = /^(-)?(\d+)(?:\.(\d{1,2}))?$/;

const NOMES_DOS_MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
] as const;

function exigirCentavosInteiros(centavos: number): void {
  if (!Number.isSafeInteger(centavos)) {
    throw new RangeError(`Valor em centavos precisa ser inteiro: ${centavos}`);
  }
}

function separarReaisECentavos(centavos: number): {
  negativo: boolean;
  reais: string;
  resto: string;
} {
  exigirCentavosInteiros(centavos);
  const absoluto = Math.abs(centavos);
  return {
    negativo: centavos < 0,
    reais: String(Math.floor(absoluto / 100)),
    resto: String(absoluto % 100).padStart(2, '0'),
  };
}

/** "R$ 1.840,00" e "-R$ 569,80", com espaço comum depois do símbolo. */
export function formatarReais(centavos: number): string {
  const { negativo, reais, resto } = separarReaisECentavos(centavos);
  const reaisComMilhar = reais.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${negativo ? '-' : ''}R$ ${reaisComMilhar},${resto}`;
}

/** Converte o texto decimal do banco ("1840.00", "1840.5", "1840") em centavos, sem ponto flutuante. */
export function converterDecimalEmCentavos(texto: string): number {
  const partes = PADRAO_DECIMAL.exec(texto.trim());
  if (!partes) {
    throw new RangeError(`Valor decimal inválido: ${texto}`);
  }
  const reais = Number(partes[2]);
  const resto = Number((partes[3] ?? '').padEnd(2, '0'));
  const centavos = reais * 100 + resto;
  exigirCentavosInteiros(centavos);
  return partes[1] && centavos !== 0 ? -centavos : centavos;
}

/** Converte centavos no texto decimal com duas casas que o banco grava: 184000 vira "1840.00". */
export function converterCentavosEmDecimal(centavos: number): string {
  const { negativo, reais, resto } = separarReaisECentavos(centavos);
  return `${negativo ? '-' : ''}${reais}.${resto}`;
}

/** "2026-12" vira "dezembro de 2026". */
export function formatarMesPorExtenso(mes: Mes): string {
  if (!validarMes(mes)) {
    throw new RangeError(`Mês inválido: ${mes}`);
  }
  const [ano, numero] = mes.split('-');
  return `${NOMES_DOS_MESES[Number(numero) - 1]} de ${ano}`;
}
