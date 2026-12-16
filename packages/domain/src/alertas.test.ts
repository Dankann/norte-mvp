import { describe, expect, it } from 'vitest';
import {
  calcularAlertas,
  calcularAlertasEnvelope,
  calcularAlertasFatura,
  calcularAlertasVencimento,
  listarChavesAlertaDasFaturas,
  montarChaveAlertaEnvelope,
  montarPrefixoChaveAlertaEnvelope,
  montarChaveAlertaFatura,
  montarChaveAlertaVencimento,
  montarMensagemAlertaEnvelope,
  montarMensagemAlertaFatura,
  montarMensagemAlertaVencimento,
} from './alertas.js';
import type { FaturaEntrada } from './entradas.js';
import {
  criarEstadoCamila,
  criarEstadoMarcos,
  criarEstadoRodrigo,
  HOJE,
  transacao,
} from './testes/cenarios.js';

function faturaFechada(vencimento: string): FaturaEntrada {
  return {
    id: 'fat',
    contaId: 'tim-ct',
    apelidoConta: 'Cartão Timbira',
    vencimento,
    valorParcialCentavos: 127540,
    status: 'FECHADA',
  };
}

describe('chaves de alerta', () => {
  it('monta as chaves de envelope, fatura e vencimento', () => {
    expect(montarChaveAlertaEnvelope('env', '2026-12', 90)).toBe('ENVELOPE:env:2026-12:90');
    expect(montarChaveAlertaFatura('fat')).toBe('FATURA:fat');
    expect(montarChaveAlertaVencimento('fat')).toBe('VENCIMENTO:fat');
  });

  it('o prefixo do envelope cobre as chaves de todas as faixas e meses dele, e só dele', () => {
    const prefixo = montarPrefixoChaveAlertaEnvelope('env');
    expect(montarChaveAlertaEnvelope('env', '2026-12', 70).startsWith(prefixo)).toBe(true);
    expect(montarChaveAlertaEnvelope('env', '2027-01', 100).startsWith(prefixo)).toBe(true);
    expect(montarChaveAlertaEnvelope('env2', '2026-12', 70).startsWith(prefixo)).toBe(false);
  });

  it('lista as chaves FATURA e VENCIMENTO de cada fatura apagada', () => {
    expect(listarChavesAlertaDasFaturas(['f1', 'f2'])).toEqual([
      'FATURA:f1',
      'VENCIMENTO:f1',
      'FATURA:f2',
      'VENCIMENTO:f2',
    ]);
    expect(listarChavesAlertaDasFaturas([])).toEqual([]);
  });
});

describe('mensagens literais', () => {
  it('R10: envelope', () => {
    expect(montarMensagemAlertaEnvelope(90, 'Alimentação', '2026-12')).toBe(
      'Você usou 90% do envelope de Alimentação em dezembro de 2026.',
    );
  });

  it('R11: fatura', () => {
    expect(montarMensagemAlertaFatura('Cartão Solário', 184000)).toBe(
      'A fatura do Cartão Solário está em R$ 1.840,00, acima do seu livre para gastar.',
    );
  });

  it('R14: vence em 2 dias', () => {
    expect(montarMensagemAlertaVencimento('Cartão Timbira', 127540, 2)).toBe(
      'A fatura do Cartão Timbira, de R$ 1.275,40, vence em 2 dias.',
    );
  });

  it('R14: vence em 1 dia, no singular', () => {
    expect(montarMensagemAlertaVencimento('Cartão Timbira', 127540, 1)).toBe(
      'A fatura do Cartão Timbira, de R$ 1.275,40, vence em 1 dia.',
    );
  });

  it('R14: vence hoje', () => {
    expect(montarMensagemAlertaVencimento('Cartão Timbira', 127540, 0)).toBe(
      'A fatura do Cartão Timbira, de R$ 1.275,40, vence hoje.',
    );
  });
});

describe('R10: alertas de envelope', () => {
  const envelope = {
    id: 'env',
    categoriaId: 'x',
    categoria: 'Alimentação',
    mes: '2026-12',
    limiteCentavos: 80000,
  };

  it.each([
    [48000, []],
    [55999, []],
    [56000, ['ENVELOPE:env:2026-12:70']],
    [73600, ['ENVELOPE:env:2026-12:70', 'ENVELOPE:env:2026-12:90']],
    [76000, ['ENVELOPE:env:2026-12:70', 'ENVELOPE:env:2026-12:90']],
  ])('consumo de %i centavos gera %j', (consumo, chaves) => {
    const transacoes = [
      transacao({ id: 't', categoriaId: 'x', data: '2026-12-10', valorCentavos: consumo }),
    ];
    expect(calcularAlertasEnvelope([envelope], transacoes).map((alerta) => alerta.chave)).toEqual(
      chaves,
    );
  });

  it('salto de 60% para 95% cria os alertas de 70% e de 90% de uma vez', () => {
    const transacoes = [
      transacao({ id: 't', categoriaId: 'x', data: '2026-12-10', valorCentavos: 76000 }),
    ];
    expect(calcularAlertasEnvelope([envelope], transacoes)).toEqual([
      {
        tipo: 'ENVELOPE',
        chave: 'ENVELOPE:env:2026-12:70',
        mensagem: 'Você usou 70% do envelope de Alimentação em dezembro de 2026.',
      },
      {
        tipo: 'ENVELOPE',
        chave: 'ENVELOPE:env:2026-12:90',
        mensagem: 'Você usou 90% do envelope de Alimentação em dezembro de 2026.',
      },
    ]);
  });
});

describe('R11: alertas de fatura', () => {
  it('Camila, Cartao Solario fora da janela: 1.840,00 > 1.248,50 gera alerta', () => {
    const fatura = criarEstadoCamila().faturas.filter((item) => item.id === 'fat-sol');
    expect(calcularAlertasFatura(fatura, 124850, HOJE)).toEqual([
      {
        tipo: 'FATURA',
        chave: 'FATURA:fat-sol',
        mensagem: 'A fatura do Cartão Solário está em R$ 1.840,00, acima do seu livre para gastar.',
      },
    ]);
  });

  it('Camila, Cartao Timbira na janela: livre sem ela e 2.208,50 e nao gera alerta', () => {
    const fatura = criarEstadoCamila().faturas.filter((item) => item.id === 'fat-tim');
    expect(calcularAlertasFatura(fatura, 124850, HOJE)).toEqual([]);
  });

  it('Marcos, Cartao Solario na janela: 1.489,90 > 920,10 gera alerta', () => {
    expect(
      calcularAlertasFatura(criarEstadoMarcos().faturas, -56980, HOJE).map(
        (alerta) => alerta.chave,
      ),
    ).toEqual(['FATURA:fat-sol']);
  });

  it('fatura FECHADA ou PAGA nao gera alerta de fatura', () => {
    const base = criarEstadoCamila().faturas.filter((item) => item.id === 'fat-sol');
    const outras = base.flatMap((fatura) => [
      { ...fatura, status: 'FECHADA' as const },
      { ...fatura, status: 'PAGA' as const },
    ]);
    expect(calcularAlertasFatura(outras, 0, HOJE)).toEqual([]);
  });
});

describe('R14: alertas de vencimento com hoje em 2026-12-15', () => {
  it('vencimento em 2026-12-17, n = 2, cria "vence em 2 dias"', () => {
    expect(calcularAlertasVencimento([faturaFechada('2026-12-17')], HOJE)).toEqual([
      {
        tipo: 'VENCIMENTO',
        chave: 'VENCIMENTO:fat',
        mensagem: 'A fatura do Cartão Timbira, de R$ 1.275,40, vence em 2 dias.',
      },
    ]);
  });

  it('vencimento em 2026-12-15, n = 0, cria "vence hoje"', () => {
    expect(
      calcularAlertasVencimento([faturaFechada('2026-12-15')], HOJE).map(
        (alerta) => alerta.mensagem,
      ),
    ).toEqual(['A fatura do Cartão Timbira, de R$ 1.275,40, vence hoje.']);
  });

  it('vencimento em 2026-12-18, n = 3, ainda cria', () => {
    expect(calcularAlertasVencimento([faturaFechada('2026-12-18')], HOJE)).toHaveLength(1);
  });

  it('vencimento em 2026-12-19, n = 4, nao cria', () => {
    expect(calcularAlertasVencimento([faturaFechada('2026-12-19')], HOJE)).toEqual([]);
  });

  it('vencimento em 2026-12-14, n = -1, nao cria', () => {
    expect(calcularAlertasVencimento([faturaFechada('2026-12-14')], HOJE)).toEqual([]);
  });

  it('fatura ABERTA que vence em 2 dias nao cria alerta de vencimento', () => {
    expect(
      calcularAlertasVencimento([{ ...faturaFechada('2026-12-17'), status: 'ABERTA' }], HOJE),
    ).toEqual([]);
  });

  it('a mensagem acompanha a data a cada recalculo, com a mesma chave', () => {
    const fatura = faturaFechada('2026-12-17');
    const ontem = calcularAlertasVencimento([fatura], '2026-12-16')[0];
    const hoje = calcularAlertasVencimento([fatura], '2026-12-17')[0];
    expect(ontem?.chave).toBe(hoje?.chave);
    expect(ontem?.mensagem).toContain('vence em 1 dia.');
    expect(hoje?.mensagem).toContain('vence hoje.');
  });
});

describe('calcularAlertas por persona', () => {
  it('Camila: ENVELOPE 70, ENVELOPE 90 e FATURA do Cartao Solario', () => {
    expect(calcularAlertas(criarEstadoCamila(), HOJE).map((alerta) => alerta.chave)).toEqual([
      'ENVELOPE:env-ali:2026-12:70',
      'ENVELOPE:env-ali:2026-12:90',
      'FATURA:fat-sol',
    ]);
  });

  it('Rodrigo e Leticia: ENVELOPE 70, 90 e 100 e VENCIMENTO da fatura fechada', () => {
    expect(calcularAlertas(criarEstadoRodrigo(), HOJE).map((alerta) => alerta.chave)).toEqual([
      'ENVELOPE:env-mer:2026-12:70',
      'ENVELOPE:env-mer:2026-12:90',
      'ENVELOPE:env-mer:2026-12:100',
      'VENCIMENTO:fat-fechada',
    ]);
  });

  it('Marcos: so o alerta FATURA do Cartao Solario', () => {
    expect(calcularAlertas(criarEstadoMarcos(), HOJE).map((alerta) => alerta.chave)).toEqual([
      'FATURA:fat-sol',
    ]);
  });

  it('recalcular com o mesmo estado devolve as mesmas chaves', () => {
    const estado = criarEstadoCamila();
    expect(calcularAlertas(estado, HOJE)).toEqual(calcularAlertas(estado, HOJE));
  });
});
