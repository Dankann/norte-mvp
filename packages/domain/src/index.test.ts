import { describe, expect, it } from 'vitest';
import * as dominio from './index.js';

describe('ponto de entrada do dominio', () => {
  it('exporta as funcoes de calculo, as constantes e os enums do contrato', () => {
    for (const nome of [
      'FUSO_HORARIO',
      'obterHoje',
      'formatarReais',
      'calcularComprometido',
      'calcularResumo',
      'calcularAlertas',
      'categorizarDescricao',
      'permitirNovaConexaoAtiva',
      'avaliarNovaConexao',
      'avaliarCriacaoConvite',
      'montarErroResposta',
      'paginar',
      'gerarCsvTransacoes',
      'FAIXAS_ENVELOPE',
      'ESCOPOS',
      'CODIGOS_ERRO',
    ]) {
      expect(dominio, nome).toHaveProperty(nome);
    }
  });
});
