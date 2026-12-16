import { describe, expect, it } from 'vitest';
import {
  converterCentavosEmDecimal,
  converterDecimalEmCentavos,
  formatarMesPorExtenso,
  formatarReais,
} from './dinheiro.js';

describe('formatarReais', () => {
  it('formata R$ 1.840,00 com separador de milhar e espaco comum', () => {
    const texto = formatarReais(184000);
    expect(texto).toBe('R$ 1.840,00');
    expect(texto).not.toContain(' ');
  });

  it('formata negativo como -R$ 569,80', () => {
    expect(formatarReais(-56980)).toBe('-R$ 569,80');
  });

  it('formata zero e centavos sozinhos', () => {
    expect(formatarReais(0)).toBe('R$ 0,00');
    expect(formatarReais(5)).toBe('R$ 0,05');
    expect(formatarReais(-5)).toBe('-R$ 0,05');
  });

  it('formata milhoes com dois separadores', () => {
    expect(formatarReais(123456789)).toBe('R$ 1.234.567,89');
  });

  it('formata os valores dos textos de alerta', () => {
    expect(formatarReais(127540)).toBe('R$ 1.275,40');
    expect(formatarReais(99999)).toBe('R$ 999,99');
  });

  it('recusa valor que nao e centavo inteiro', () => {
    expect(() => formatarReais(10.5)).toThrow(RangeError);
  });
});

describe('conversao entre decimal e centavos', () => {
  it('le o decimal com duas casas do banco', () => {
    expect(converterDecimalEmCentavos('1840.00')).toBe(184000);
    expect(converterDecimalEmCentavos('0.05')).toBe(5);
  });

  it('le decimal sem casas ou com uma casa', () => {
    expect(converterDecimalEmCentavos('1840')).toBe(184000);
    expect(converterDecimalEmCentavos('1840.5')).toBe(184050);
  });

  it('le negativo', () => {
    expect(converterDecimalEmCentavos('-569.80')).toBe(-56980);
    expect(converterDecimalEmCentavos('-0.00')).toBe(0);
  });

  it('nao erra por ponto flutuante', () => {
    expect(converterDecimalEmCentavos('0.29')).toBe(29);
    expect(converterDecimalEmCentavos('1701.50')).toBe(170150);
  });

  it('recusa mais de duas casas ou texto invalido', () => {
    expect(() => converterDecimalEmCentavos('1.234')).toThrow(RangeError);
    expect(() => converterDecimalEmCentavos('1,50')).toThrow(RangeError);
    expect(() => converterDecimalEmCentavos('abc')).toThrow(RangeError);
  });

  it('escreve centavos como decimal com duas casas', () => {
    expect(converterCentavosEmDecimal(184000)).toBe('1840.00');
    expect(converterCentavosEmDecimal(5)).toBe('0.05');
    expect(converterCentavosEmDecimal(-56980)).toBe('-569.80');
  });

  it('ida e volta preservam o valor', () => {
    for (const centavos of [0, 1, 99, 100, 170150, -56980]) {
      expect(converterDecimalEmCentavos(converterCentavosEmDecimal(centavos))).toBe(centavos);
    }
  });
});

describe('formatarMesPorExtenso', () => {
  it('formata dezembro de 2026 em minusculas', () => {
    expect(formatarMesPorExtenso('2026-12')).toBe('dezembro de 2026');
  });

  it('formata marco com cedilha', () => {
    expect(formatarMesPorExtenso('2027-03')).toBe('março de 2027');
  });

  it('formata janeiro', () => {
    expect(formatarMesPorExtenso('2027-01')).toBe('janeiro de 2027');
  });

  it('recusa mes invalido', () => {
    expect(() => formatarMesPorExtenso('2026-13')).toThrow(RangeError);
  });
});
