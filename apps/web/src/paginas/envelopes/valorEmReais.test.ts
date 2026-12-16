import { describe, expect, it } from 'vitest';
import { formatarReaisParaCampo, lerReaisEmCentavos } from './valorEmReais';

describe('lerReaisEmCentavos', () => {
  it.each([
    ['800', 80000],
    ['800,5', 80050],
    ['0,10', 10],
    ['1.200,00', 120000],
    ['1.200', 120000],
    ['1200.99', 120099],
    ['R$ 736,00', 73600],
    [' 19,99 ', 1999],
  ])('converte "%s" em %i centavos inteiros', (texto, centavos) => {
    expect(lerReaisEmCentavos(texto)).toBe(centavos);
  });

  it.each(['', 'abc', '-10', '0', '0,00', '10,999', '1.20.0', '12,3,4'])(
    'recusa "%s" porque não é um valor positivo',
    (texto) => {
      expect(lerReaisEmCentavos(texto)).toBeNull();
    },
  );
});

describe('formatarReaisParaCampo', () => {
  it('mostra o limite sem o símbolo, no formato que o campo lê de volta', () => {
    expect(formatarReaisParaCampo(120000)).toBe('1.200,00');
    expect(lerReaisEmCentavos(formatarReaisParaCampo(120000))).toBe(120000);
  });
});
