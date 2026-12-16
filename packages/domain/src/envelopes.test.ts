import { describe, expect, it } from 'vitest';
import {
  calcularConsumoEnvelope,
  calcularPercentualEnvelope,
  FAIXAS_ENVELOPE,
  listarFaixasAtingidas,
  montarEnvelopeResposta,
  obterMaiorFaixaPorPercentual,
  verificarFaixaAtingida,
} from './envelopes.js';
import { criarEstadoCamila, criarEstadoRodrigo, transacao } from './testes/cenarios.js';

const LIMITE = 80000;

describe('R10: tabela com limite de R$ 800,00', () => {
  it.each([
    [48000, 60, []],
    [55999, 69, []],
    [56000, 70, [70]],
    [73600, 92, [70, 90]],
    [76000, 95, [70, 90]],
  ])('consumo de %i centavos da percentual %i e faixas %j', (consumo, percentual, faixas) => {
    expect(calcularPercentualEnvelope(consumo, LIMITE)).toBe(percentual);
    expect(listarFaixasAtingidas(consumo, LIMITE)).toEqual(faixas);
  });

  it('percentual passa de 100: R$ 1.314,60 de R$ 1.200,00 da 109 e as tres faixas', () => {
    expect(calcularPercentualEnvelope(131460, 120000)).toBe(109);
    expect(listarFaixasAtingidas(131460, 120000)).toEqual([70, 90, 100]);
  });

  it('exatamente o limite atinge a faixa de 100', () => {
    expect(verificarFaixaAtingida(LIMITE, LIMITE, 100)).toBe(true);
    expect(verificarFaixaAtingida(LIMITE - 1, LIMITE, 100)).toBe(false);
  });

  it('as faixas sao 70, 90 e 100', () => {
    expect(FAIXAS_ENVELOPE).toEqual([70, 90, 100]);
  });
});

describe('R10: consumo', () => {
  it('Camila: 180,00 + 150,00 + 142,50 + 138,50 + 125,00 = R$ 736,00 em Alimentacao', () => {
    expect(calcularConsumoEnvelope(criarEstadoCamila().transacoes, 'alimentacao', '2026-12')).toBe(
      73600,
    );
  });

  it('Rodrigo e Leticia: R$ 1.314,60 em Mercado, somando as contas dos dois', () => {
    expect(calcularConsumoEnvelope(criarEstadoRodrigo().transacoes, 'mercado', '2026-12')).toBe(
      131460,
    );
  });

  it('so conta SAIDA da categoria com data no mes do envelope', () => {
    const transacoes = [
      transacao({ id: 'a', categoriaId: 'x', data: '2026-12-01', valorCentavos: 100 }),
      transacao({ id: 'b', categoriaId: 'x', data: '2026-12-31', valorCentavos: 200 }),
      transacao({ id: 'c', categoriaId: 'x', data: '2026-11-30', valorCentavos: 400 }),
      transacao({ id: 'd', categoriaId: 'x', data: '2027-01-01', valorCentavos: 800 }),
      transacao({
        id: 'e',
        categoriaId: 'x',
        data: '2026-12-10',
        valorCentavos: 1600,
        tipo: 'ENTRADA',
      }),
      transacao({ id: 'f', categoriaId: 'y', data: '2026-12-10', valorCentavos: 3200 }),
    ];
    expect(calcularConsumoEnvelope(transacoes, 'x', '2026-12')).toBe(300);
  });

  it('compra parcelada conta pela parcela lancada no mes', () => {
    const transacoes = [
      transacao({
        id: 'p1',
        categoriaId: 'x',
        data: '2026-11-10',
        valorCentavos: 5000,
        parcelaAtual: 1,
        parcelasTotal: 3,
      }),
      transacao({
        id: 'p2',
        categoriaId: 'x',
        data: '2026-12-10',
        valorCentavos: 5000,
        parcelaAtual: 2,
        parcelasTotal: 3,
      }),
    ];
    expect(calcularConsumoEnvelope(transacoes, 'x', '2026-12')).toBe(5000);
  });
});

describe('faixa para a tela', () => {
  it('devolve a maior faixa atingida pelo percentual', () => {
    expect(obterMaiorFaixaPorPercentual(69)).toBeNull();
    expect(obterMaiorFaixaPorPercentual(70)).toBe(70);
    expect(obterMaiorFaixaPorPercentual(95)).toBe(90);
    expect(obterMaiorFaixaPorPercentual(109)).toBe(100);
  });
});

describe('montarEnvelopeResposta', () => {
  it('Camila: envelope de Alimentacao com consumo de R$ 736,00 e percentual 92', () => {
    const estado = criarEstadoCamila();
    const envelope = estado.envelopes[0];
    if (!envelope) throw new Error('cenario sem envelope');
    expect(montarEnvelopeResposta(envelope, estado.transacoes)).toEqual({
      id: 'env-ali',
      categoriaId: 'alimentacao',
      categoria: 'Alimentação',
      mes: '2026-12',
      limiteCentavos: 80000,
      consumoCentavos: 73600,
      percentual: 92,
    });
  });
});
