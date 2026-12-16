import { describe, expect, it } from 'vitest';
import { FUSO_HORARIO } from './index.js';

describe('dominio', () => {
  it('expoe o fuso horario fixo do produto', () => {
    expect(FUSO_HORARIO).toBe('America/Sao_Paulo');
  });
});
