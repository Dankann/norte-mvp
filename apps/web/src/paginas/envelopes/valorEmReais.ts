import { converterDecimalEmCentavos, formatarReais } from '@norte/domain';

const SO_VIRGULA = /^\d+(,\d{1,2})?$/;
const COM_MILHAR = /^\d{1,3}(\.\d{3})+(,\d{1,2})?$/;
const SO_PONTO = /^\d+\.\d{1,2}$/;

/**
 * Lê o valor em reais digitado ("800", "800,5", "1.200,00" ou "1200.00") e devolve centavos
 * inteiros pela conversão do domínio, sem passar por ponto flutuante. Devolve `null` para texto
 * que não é um valor positivo.
 */
export function lerReaisEmCentavos(texto: string): number | null {
  const limpo = texto.trim().replace(/^R\$\s*/, '');
  let decimal: string;
  if (SO_VIRGULA.test(limpo) || COM_MILHAR.test(limpo)) {
    decimal = limpo.replace(/\./g, '').replace(',', '.');
  } else if (SO_PONTO.test(limpo)) {
    decimal = limpo;
  } else {
    return null;
  }
  const centavos = converterDecimalEmCentavos(decimal);
  return centavos > 0 ? centavos : null;
}

/** Centavos no formato que o campo aceita de volta: 120000 vira "1.200,00". */
export function formatarReaisParaCampo(centavos: number): string {
  return formatarReais(centavos).replace(/^R\$\s/, '');
}
