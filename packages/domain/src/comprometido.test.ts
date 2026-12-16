import { describe, expect, it } from 'vitest';
import {
  calcularComprometido,
  listarFaturasComprometidas,
  listarParcelasComprometidas,
  listarRecorrenciasComprometidas,
  montarDescricaoFatura,
  montarDescricaoParcela,
  projetarParcelasFuturas,
  validarDiasComprometido,
} from './comprometido.js';
import { criarJanela } from './datas.js';
import type { FaturaEntrada, RecorrenciaEntrada } from './entradas.js';
import {
  criarEstadoCamila,
  criarEstadoMarcos,
  criarEstadoRodrigo,
  HOJE,
  transacao,
} from './testes/cenarios.js';

const janela = criarJanela(HOJE, 30);

function fatura(dados: Partial<FaturaEntrada> & Pick<FaturaEntrada, 'vencimento'>): FaturaEntrada {
  return {
    id: 'f',
    contaId: 'cartao',
    apelidoConta: 'Cartão Timbira',
    valorParcialCentavos: 10000,
    status: 'ABERTA',
    ...dados,
  };
}

function recorrencia(diaPrevisto: number, valorEstimadoCentavos = 3990): RecorrenciaEntrada {
  return {
    id: 'r',
    contaId: 'conta',
    descricao: 'Cinelume Streaming',
    valorEstimadoCentavos,
    diaPrevisto,
  };
}

describe('R8: tabela de datas com hoje em 2026-12-15', () => {
  it('fatura ABERTA com vencimento em 2026-12-27 entra', () => {
    expect(listarFaturasComprometidas([fatura({ vencimento: '2026-12-27' })], janela)).toHaveLength(
      1,
    );
  });

  it('fatura ABERTA com vencimento em 2027-01-19 nao entra', () => {
    expect(listarFaturasComprometidas([fatura({ vencimento: '2027-01-19' })], janela)).toEqual([]);
  });

  it('transacao 4/10 de 2026-11-30 projeta a parcela k=1 em 2026-12-30, que entra, e a k=2 em 2027-01-30, que nao entra', () => {
    const compra = [
      transacao({
        id: 't',
        data: '2026-11-30',
        valorCentavos: 35000,
        parcelaAtual: 4,
        parcelasTotal: 10,
      }),
    ];
    const projetadas = projetarParcelasFuturas(compra);
    expect(projetadas.map((parcela) => parcela.data).slice(0, 2)).toEqual([
      '2026-12-30',
      '2027-01-30',
    ]);
    expect(listarParcelasComprometidas(compra, janela).map((item) => item.data)).toEqual([
      '2026-12-30',
    ]);
  });

  it('recorrencia com dia previsto 5 entra em 2027-01-05', () => {
    expect(
      listarRecorrenciasComprometidas([recorrencia(5)], janela).map((item) => item.data),
    ).toEqual(['2027-01-05']);
  });

  it('recorrencia com dia previsto 20 entra em 2026-12-20', () => {
    expect(
      listarRecorrenciasComprometidas([recorrencia(20)], janela).map((item) => item.data),
    ).toEqual(['2026-12-20']);
  });
});

describe('R8: faturas', () => {
  it('fatura FECHADA na janela entra', () => {
    expect(
      listarFaturasComprometidas([fatura({ vencimento: '2026-12-17', status: 'FECHADA' })], janela),
    ).toHaveLength(1);
  });

  it('fatura PAGA fica fora mesmo com vencimento na janela', () => {
    expect(
      listarFaturasComprometidas([fatura({ vencimento: '2026-12-27', status: 'PAGA' })], janela),
    ).toEqual([]);
  });

  it('fatura entra pelo valor parcial, com descricao e conta', () => {
    expect(
      listarFaturasComprometidas(
        [fatura({ vencimento: '2026-12-27', valorParcialCentavos: 96000, contaId: 'tim-ct' })],
        janela,
      ),
    ).toEqual([
      {
        descricao: 'Fatura do Cartão Timbira',
        data: '2026-12-27',
        valorCentavos: 96000,
        contaId: 'tim-ct',
      },
    ]);
  });
});

describe('R8: parcelas futuras', () => {
  it('ajuste de fim de mes: 1/3 de 2027-01-31 projeta 2027-02-28 e 2027-03-31', () => {
    const projetadas = projetarParcelasFuturas([
      transacao({
        id: 't',
        data: '2027-01-31',
        valorCentavos: 100,
        parcelaAtual: 1,
        parcelasTotal: 3,
      }),
    ]);
    expect(projetadas.map((parcela) => [parcela.numero, parcela.data])).toEqual([
      [2, '2027-02-28'],
      [3, '2027-03-31'],
    ]);
  });

  it('so a transacao de maior parcela atual da compra projeta as restantes', () => {
    const projetadas = projetarParcelasFuturas([
      transacao({
        id: 'p3',
        data: '2026-10-30',
        valorCentavos: 35000,
        parcelaAtual: 3,
        parcelasTotal: 10,
        compraId: 'nb',
      }),
      transacao({
        id: 'p4',
        data: '2026-11-30',
        valorCentavos: 35000,
        parcelaAtual: 4,
        parcelasTotal: 10,
        compraId: 'nb',
      }),
    ]);
    expect(projetadas).toHaveLength(6);
    expect(projetadas.every((parcela) => parcela.transacaoId === 'p4')).toBe(true);
  });

  it('transacao parcelada sem compraId e uma compra propria', () => {
    const projetadas = projetarParcelasFuturas([
      transacao({
        id: 'a',
        data: '2026-11-30',
        valorCentavos: 100,
        parcelaAtual: 1,
        parcelasTotal: 2,
      }),
      transacao({
        id: 'b',
        data: '2026-11-20',
        valorCentavos: 200,
        parcelaAtual: 1,
        parcelasTotal: 2,
      }),
    ]);
    expect(projetadas.map((parcela) => parcela.transacaoId).sort()).toEqual(['a', 'b']);
  });

  it('ultima parcela lancada e transacao sem parcelamento nao projetam nada', () => {
    expect(
      projetarParcelasFuturas([
        transacao({
          id: 'fim',
          data: '2026-11-30',
          valorCentavos: 100,
          parcelaAtual: 6,
          parcelasTotal: 6,
        }),
        transacao({ id: 'avista', data: '2026-11-30', valorCentavos: 100 }),
      ]),
    ).toEqual([]);
  });

  it('cada parcela entra pelo valor de uma parcela, com o numero na descricao', () => {
    expect(
      listarParcelasComprometidas(
        [
          transacao({
            id: 't',
            contaId: 'sol-ct',
            descricao: 'Notebook',
            data: '2026-11-30',
            valorCentavos: 35000,
            parcelaAtual: 4,
            parcelasTotal: 10,
          }),
        ],
        janela,
      ),
    ).toEqual([
      { descricao: 'Notebook (5/10)', data: '2026-12-30', valorCentavos: 35000, contaId: 'sol-ct' },
    ]);
  });
});

describe('R8: recorrencias', () => {
  it('ocorrencia dupla: hoje em 2027-04-05, R$ 39,90 no dia 5 soma R$ 79,80', () => {
    const resultado = calcularComprometido(
      { faturas: [], transacoes: [], recorrencias: [recorrencia(5)] },
      '2027-04-05',
    );
    expect(resultado.recorrencias.map((item) => item.data)).toEqual(['2027-04-05', '2027-05-05']);
    expect(resultado.totalCentavos).toBe(7980);
  });

  it('ocorrencia simples: hoje em 2027-04-06, R$ 39,90 no dia 5 soma R$ 39,90', () => {
    const resultado = calcularComprometido(
      { faturas: [], transacoes: [], recorrencias: [recorrencia(5)] },
      '2027-04-06',
    );
    expect(resultado.recorrencias.map((item) => item.data)).toEqual(['2027-05-05']);
    expect(resultado.totalCentavos).toBe(3990);
  });

  it('dia previsto 31 vale o ultimo dia de fevereiro', () => {
    expect(
      listarRecorrenciasComprometidas([recorrencia(31)], criarJanela('2027-02-01', 30)).map(
        (item) => item.data,
      ),
    ).toEqual(['2027-02-28']);
  });
});

describe('R8: calcularComprometido', () => {
  it('Camila: 960,00 + 539,90 + 201,60 = R$ 1.701,50', () => {
    const resultado = calcularComprometido(criarEstadoCamila(), HOJE);
    expect(resultado.dias).toBe(30);
    expect(resultado.faturas.map((item) => item.valorCentavos)).toEqual([96000]);
    expect(resultado.parcelas.reduce((soma, item) => soma + item.valorCentavos, 0)).toBe(53990);
    expect(resultado.recorrencias.reduce((soma, item) => soma + item.valorCentavos, 0)).toBe(20160);
    expect(resultado.totalCentavos).toBe(170150);
  });

  it('Rodrigo e Leticia: 1.275,40 + 210,00 + 149,80 = R$ 1.635,20', () => {
    expect(calcularComprometido(criarEstadoRodrigo(), HOJE).totalCentavos).toBe(163520);
  });

  it('Marcos: 1.489,90 + 290,40 + 219,80 = R$ 2.000,10', () => {
    expect(calcularComprometido(criarEstadoMarcos(), HOJE).totalCentavos).toBe(200010);
  });

  it('ordena os itens de cada parte pela data', () => {
    const resultado = calcularComprometido(criarEstadoCamila(), HOJE);
    expect(resultado.recorrencias.map((item) => item.data)).toEqual([
      '2026-12-20',
      '2026-12-26',
      '2027-01-02',
      '2027-01-09',
    ]);
  });

  it('respeita a janela pedida em dias', () => {
    const resultado = calcularComprometido(criarEstadoCamila(), HOJE, 5);
    expect(resultado.dias).toBe(5);
    expect(resultado.totalCentavos).toBe(3990);
  });
});

describe('parametro dias', () => {
  it('aceita de 1 a 90', () => {
    expect(validarDiasComprometido(1)).toEqual([]);
    expect(validarDiasComprometido(90)).toEqual([]);
  });

  it('recusa 0, 91 e numero quebrado', () => {
    for (const dias of [0, 91, 2.5]) {
      expect(validarDiasComprometido(dias)).toEqual([
        { campo: 'dias', mensagem: 'dias deve ser um número inteiro de 1 a 90.' },
      ]);
    }
  });
});

describe('descricoes', () => {
  it('monta a descricao da fatura e da parcela', () => {
    expect(montarDescricaoFatura('Cartão Solário')).toBe('Fatura do Cartão Solário');
    expect(montarDescricaoParcela('Notebook', 5, 10)).toBe('Notebook (5/10)');
  });
});
