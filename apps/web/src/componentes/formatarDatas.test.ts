import { describe, expect, it } from 'vitest';
import { formatarData, formatarDataDoInstante, formatarDataHora } from './formatarDatas';

describe('formatarDatas', () => {
  it('mostra a data no formato dia, mês e ano', () => {
    expect(formatarData('2026-12-05')).toBe('05/12/2026');
  });

  it('recusa texto que não é data', () => {
    expect(() => formatarData('2026-13-01')).toThrow(RangeError);
  });

  it('usa o dia de São Paulo para um instante da madrugada em UTC', () => {
    expect(formatarDataDoInstante('2027-01-01T02:00:00.000Z')).toBe('31/12/2026');
  });

  it('mostra dia e hora no horário de São Paulo', () => {
    expect(formatarDataHora('2026-12-15T15:04:05.000Z')).toBe('15/12/2026, 12:04');
  });
});
