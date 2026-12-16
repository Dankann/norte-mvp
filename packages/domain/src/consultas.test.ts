import { describe, expect, it } from 'vitest';
import {
  calcularDeslocamento,
  filtrarTransacoes,
  normalizarPaginacao,
  paginar,
  TAMANHO_PAGINA_MAXIMO,
  TAMANHO_PAGINA_PADRAO,
  validarConsultaEnvelopes,
  validarConsultaTransacoes,
  validarPaginacao,
} from './consultas.js';

describe('paginacao', () => {
  it('pagina comeca em 1 e tamanho tem padrao 20', () => {
    expect(TAMANHO_PAGINA_PADRAO).toBe(20);
    expect(normalizarPaginacao({})).toEqual({ pagina: 1, tamanho: 20 });
    expect(normalizarPaginacao({ pagina: 3, tamanho: 50 })).toEqual({ pagina: 3, tamanho: 50 });
  });

  it('tamanho acima de 100 responde erro de entrada', () => {
    expect(TAMANHO_PAGINA_MAXIMO).toBe(100);
    expect(validarPaginacao({ tamanho: 100 })).toEqual([]);
    expect(validarPaginacao({ tamanho: 101 }).map((detalhe) => detalhe.campo)).toEqual(['tamanho']);
  });

  it('pagina menor que 1 responde erro de entrada', () => {
    expect(validarPaginacao({ pagina: 0 }).map((detalhe) => detalhe.campo)).toEqual(['pagina']);
  });

  it('calcula o deslocamento da pagina', () => {
    expect(calcularDeslocamento({ pagina: 3, tamanho: 20 })).toBe(40);
  });

  it('recorta a lista e informa o total', () => {
    const itens = Array.from({ length: 45 }, (_, indice) => indice);
    expect(paginar(itens, { pagina: 3, tamanho: 20 })).toEqual({
      itens: [40, 41, 42, 43, 44],
      pagina: 3,
      tamanho: 20,
      total: 45,
    });
  });
});

describe('filtros de GET /transacoes', () => {
  const itens = [
    {
      id: '1',
      contaId: 'a',
      categoriaId: 'mercado',
      data: '2026-12-01',
      descricao: 'MERCADO PAGO*LOJA',
    },
    {
      id: '2',
      contaId: 'b',
      categoriaId: 'saude',
      data: '2026-12-10',
      descricao: 'Farmácia Central',
    },
    { id: '3', contaId: 'a', categoriaId: null, data: '2026-12-20', descricao: 'Padaria' },
  ];

  it('filtra por conta e por categoria', () => {
    expect(filtrarTransacoes(itens, { conta: 'a' }).map((item) => item.id)).toEqual(['1', '3']);
    expect(filtrarTransacoes(itens, { categoria: 'saude' }).map((item) => item.id)).toEqual(['2']);
  });

  it('de e ate sao inclusivos', () => {
    expect(
      filtrarTransacoes(itens, { de: '2026-12-10', ate: '2026-12-20' }).map((item) => item.id),
    ).toEqual(['2', '3']);
  });

  it('q busca na descricao sem diferenciar caixa', () => {
    expect(filtrarTransacoes(itens, { q: 'mercado' }).map((item) => item.id)).toEqual(['1']);
    expect(filtrarTransacoes(itens, { q: '  ' }).map((item) => item.id)).toEqual(['1', '2', '3']);
  });

  it('valida as datas e a paginacao da consulta', () => {
    expect(validarConsultaTransacoes({ de: '2026-12-01', ate: '2026-12-31' })).toEqual([]);
    expect(
      validarConsultaTransacoes({ de: '01/12/2026', tamanho: 500 }).map((detalhe) => detalhe.campo),
    ).toEqual(['tamanho', 'de']);
  });
});

describe('consulta de GET /envelopes', () => {
  it('aceita mes ausente ou no formato AAAA-MM', () => {
    expect(validarConsultaEnvelopes({})).toEqual([]);
    expect(validarConsultaEnvelopes({ mes: '2026-12' })).toEqual([]);
  });

  it('recusa mes fora do formato ou com mês inexistente', () => {
    for (const mes of ['2026-13', '2026-1', '12/2026', '']) {
      expect(validarConsultaEnvelopes({ mes }).map((detalhe) => detalhe.campo)).toEqual(['mes']);
    }
  });
});
