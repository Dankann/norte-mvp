import { describe, expect, it } from 'vitest';
import { FUSO_DA_CARGA, INSTITUICAO_EXEMPLO } from './index.js';

describe('carga ficticia', () => {
  it('le o JSON da instituicao e o simbolo do dominio', () => {
    expect(INSTITUICAO_EXEMPLO.nome).toBe('Banco Exemplo');
    expect(FUSO_DA_CARGA).toBe('America/Sao_Paulo');
  });
});
