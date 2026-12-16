import { describe, expect, it } from 'vitest';
import { CODIGOS_ERRO, STATUS_POR_CODIGO_ERRO } from './contratos/erros.js';
import { MENSAGENS_ERRO, montarErroResposta, recusar } from './erros.js';

describe('codigos de erro', () => {
  it('cada codigo tem o status HTTP de standards.md', () => {
    expect(STATUS_POR_CODIGO_ERRO).toEqual({
      ENTRADA_INVALIDA: 400,
      NAO_AUTENTICADO: 401,
      SEM_PERMISSAO: 403,
      LIMITE_PLANO: 403,
      NAO_ENCONTRADO: 404,
      CONFLITO: 409,
      ERRO_INTERNO: 500,
    });
  });

  it('todo codigo tem mensagem padrao', () => {
    for (const codigo of CODIGOS_ERRO) {
      expect(MENSAGENS_ERRO[codigo]).not.toBe('');
    }
  });
});

describe('corpo de erro', () => {
  it('monta { codigo, mensagem, detalhes } com detalhes vazios fora de ENTRADA_INVALIDA', () => {
    expect(montarErroResposta('CONFLITO', 'x', [{ campo: 'a', mensagem: 'b' }])).toEqual({
      codigo: 'CONFLITO',
      mensagem: 'x',
      detalhes: [],
    });
  });

  it('ENTRADA_INVALIDA traz a lista de campos', () => {
    expect(
      montarErroResposta('ENTRADA_INVALIDA', undefined, [{ campo: 'dias', mensagem: 'inválido' }]),
    ).toEqual({
      codigo: 'ENTRADA_INVALIDA',
      mensagem: MENSAGENS_ERRO.ENTRADA_INVALIDA,
      detalhes: [{ campo: 'dias', mensagem: 'inválido' }],
    });
  });

  it('ERRO_INTERNO usa a mensagem generica', () => {
    expect(montarErroResposta('ERRO_INTERNO').mensagem).toBe(MENSAGENS_ERRO.ERRO_INTERNO);
  });

  it('recusar usa a mensagem padrao quando nao recebe outra', () => {
    expect(recusar('NAO_ENCONTRADO')).toEqual({
      codigo: 'NAO_ENCONTRADO',
      mensagem: 'Recurso não encontrado.',
    });
  });
});
