// Conversões entre os tipos do Prisma e os do domínio. Só os repositories as usam (ADR-09).
import { converterCentavosEmDecimal, converterDecimalEmCentavos, type Data } from '@norte/domain';

/** Valor `Decimal` do Prisma, ou qualquer objeto que saiba se escrever com duas casas. */
interface DecimalLegivel {
  toFixed(casas: number): string;
}

export function lerCentavos(valor: DecimalLegivel): number {
  return converterDecimalEmCentavos(valor.toFixed(2));
}

export function lerCentavosOpcional(valor: DecimalLegivel | null): number | null {
  return valor === null ? null : lerCentavos(valor);
}

/** Texto decimal que o Prisma aceita em colunas `decimal(14,2)`. */
export function gravarCentavos(centavos: number): string {
  return converterCentavosEmDecimal(centavos);
}

export function gravarCentavosOpcional(centavos: number | null): string | null {
  return centavos === null ? null : gravarCentavos(centavos);
}

/** Coluna `date`: o Prisma entrega meia-noite UTC do dia gravado. */
export function lerData(valor: Date): Data {
  return valor.toISOString().slice(0, 10);
}

export function gravarData(data: Data): Date {
  return new Date(`${data}T00:00:00.000Z`);
}

/** Coluna `timestamp` em ISO 8601 UTC, o formato de data e hora do JSON. */
export function lerDataHora(valor: Date): string {
  return valor.toISOString();
}

export function lerDataHoraOpcional(valor: Date | null): string | null {
  return valor === null ? null : valor.toISOString();
}
