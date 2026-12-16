import { describe, expect, it } from 'vitest';
import {
  agruparSaldoPorInstituicao,
  agruparSaldoPorTipo,
  calcularLivreParaGastar,
  calcularResumo,
  calcularSaldoConsolidado,
  contarConexoesDesatualizadas,
  listarCartoes,
  somarSaldoCorrente,
} from './livre-para-gastar.js';
import {
  criarEstadoCamila,
  criarEstadoMarcos,
  criarEstadoRodrigo,
  HOJE,
} from './testes/cenarios.js';

describe('R9: livre para gastar', () => {
  it('Camila: correntes de 2.300,00 e 650,00 somam R$ 2.950,00', () => {
    expect(somarSaldoCorrente(criarEstadoCamila().contas)).toBe(295000);
  });

  it('Camila: 2.950,00 - 1.701,50 = R$ 1.248,50', () => {
    expect(calcularLivreParaGastar(criarEstadoCamila().contas, 170150)).toBe(124850);
  });

  it('Marcos: 1.430,30 - 2.000,10 = -R$ 569,80, valor negativo permitido', () => {
    expect(calcularLivreParaGastar(criarEstadoMarcos().contas, 200010)).toBe(-56980);
  });

  it('poupanca, investimento e cartao nao entram no livre', () => {
    const contas = criarEstadoCamila().contas.filter((conta) => conta.tipo !== 'CORRENTE');
    expect(calcularLivreParaGastar(contas, 0)).toBe(0);
  });
});

describe('R9: saldo consolidado', () => {
  it('Camila: 2.300,00 + 8.000,00 + 650,00 + 25.300,00 = R$ 36.250,00, sem os cartoes', () => {
    expect(calcularSaldoConsolidado(criarEstadoCamila().contas)).toBe(3625000);
  });

  it('Rodrigo e Leticia: R$ 10.870,00', () => {
    expect(calcularSaldoConsolidado(criarEstadoRodrigo().contas)).toBe(1087000);
  });

  it('Marcos: 1.250,00 + 180,30 = R$ 1.430,30', () => {
    expect(calcularSaldoConsolidado(criarEstadoMarcos().contas)).toBe(143030);
  });

  it('Camila por instituicao: Solario 10.300,00, Timbira 650,00, Cumeeira 25.300,00, por nome', () => {
    expect(agruparSaldoPorInstituicao(criarEstadoCamila().contas)).toEqual([
      { instituicaoId: 'sol', nome: 'Banco Solário', saldoCentavos: 1030000 },
      { instituicaoId: 'tim', nome: 'Banco Timbira', saldoCentavos: 65000 },
      { instituicaoId: 'cum', nome: 'Corretora Cumeeira', saldoCentavos: 2530000 },
    ]);
  });

  it('Camila por tipo: corrente 2.950,00, poupanca 8.000,00, investimento 25.300,00', () => {
    expect(agruparSaldoPorTipo(criarEstadoCamila().contas)).toEqual([
      { tipo: 'CORRENTE', saldoCentavos: 295000 },
      { tipo: 'POUPANCA', saldoCentavos: 800000 },
      { tipo: 'INVESTIMENTO', saldoCentavos: 2530000 },
    ]);
  });

  it('por tipo traz so os tipos que tem conta', () => {
    expect(agruparSaldoPorTipo(criarEstadoMarcos().contas)).toEqual([
      { tipo: 'CORRENTE', saldoCentavos: 143030 },
    ]);
  });

  it('cartao aparece a parte, com a fatura aberta e o limite', () => {
    expect(listarCartoes(criarEstadoCamila().contas)).toEqual([
      {
        contaId: 'sol-ct',
        apelido: 'Cartão Solário',
        faturaAbertaCentavos: 184000,
        limiteCentavos: 800000,
      },
      {
        contaId: 'tim-ct',
        apelido: 'Cartão Timbira',
        faturaAbertaCentavos: 96000,
        limiteCentavos: 500000,
      },
    ]);
  });
});

describe('resumo', () => {
  it('conta as conexoes EXPIRADA como desatualizadas', () => {
    expect(
      contarConexoesDesatualizadas([
        { status: 'ATIVA' },
        { status: 'EXPIRADA' },
        { status: 'REVOGADA' },
      ]),
    ).toBe(1);
  });

  it('Camila: monta GET /resumo com consolidado, comprometido e livre', () => {
    const resumo = calcularResumo(criarEstadoCamila(), [{ status: 'ATIVA' }], HOJE);
    expect(resumo.saldoConsolidadoCentavos).toBe(3625000);
    expect(resumo.comprometido30Centavos).toBe(170150);
    expect(resumo.livreParaGastarCentavos).toBe(124850);
    expect(resumo.conexoesDesatualizadas).toBe(0);
    expect(resumo.cartoes).toHaveLength(2);
    expect(resumo.porInstituicao).toHaveLength(3);
    expect(resumo.porTipo).toHaveLength(3);
  });

  it('Rodrigo e Leticia: livre de 5.870,00 - 1.635,20 = R$ 4.234,80', () => {
    expect(calcularResumo(criarEstadoRodrigo(), [], HOJE).livreParaGastarCentavos).toBe(423480);
  });

  it('Marcos: livre de -R$ 569,80 no resumo', () => {
    expect(calcularResumo(criarEstadoMarcos(), [], HOJE).livreParaGastarCentavos).toBe(-56980);
  });
});
