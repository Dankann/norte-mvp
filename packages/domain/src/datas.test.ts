import { describe, expect, it } from 'vitest';
import {
  calcularDiasAteExpirar,
  calcularDiferencaEmDias,
  converterInstanteEmData,
  criarJanela,
  estaNaJanela,
  FUSO_HORARIO,
  limitarDiaAoMesCorrente,
  listarOcorrenciasDoDia,
  obterDiaDoMes,
  obterHoje,
  obterMes,
  obterUltimoDiaDoMes,
  somarDias,
  somarDiasAoInstante,
  somarMeses,
  somarMesesAoInstante,
  validarData,
  validarMes,
  verificarInstantePassado,
} from './datas.js';

describe('fuso e hoje', () => {
  it('usa o fuso America/Sao_Paulo', () => {
    expect(FUSO_HORARIO).toBe('America/Sao_Paulo');
  });

  it('hoje em Sao Paulo ainda e o dia anterior as 23h30 locais, mesmo com o UTC no dia seguinte', () => {
    expect(obterHoje(new Date('2026-12-16T02:30:00.000Z'))).toBe('2026-12-15');
  });

  it('hoje vira a meia-noite de Sao Paulo, as 3h UTC', () => {
    expect(obterHoje(new Date('2026-12-16T03:00:00.000Z'))).toBe('2026-12-16');
  });

  it('hoje aceita o instante como texto ISO', () => {
    expect(obterHoje('2027-01-01T02:59:59.999Z')).toBe('2026-12-31');
  });

  it('sem argumento le o relogio e devolve uma data valida', () => {
    expect(validarData(obterHoje())).toBe(true);
  });

  it('converte um instante ISO na data de Sao Paulo', () => {
    expect(converterInstanteEmData('2027-03-01T01:00:00.000Z')).toBe('2027-02-28');
  });

  it('recusa instante invalido', () => {
    expect(() => converterInstanteEmData('nao-e-data')).toThrow(RangeError);
  });
});

describe('validacao de data e mes', () => {
  it('aceita 29 de fevereiro em ano bissexto', () => {
    expect(validarData('2028-02-29')).toBe(true);
  });

  it('recusa 29 de fevereiro em ano nao bissexto', () => {
    expect(validarData('2027-02-29')).toBe(false);
  });

  it('recusa mes 13, dia zero e formato errado', () => {
    expect(validarData('2026-13-01')).toBe(false);
    expect(validarData('2026-12-00')).toBe(false);
    expect(validarData('15/12/2026')).toBe(false);
  });

  it('valida mes no formato AAAA-MM', () => {
    expect(validarMes('2026-12')).toBe(true);
    expect(validarMes('2026-00')).toBe(false);
    expect(validarMes('2026-1')).toBe(false);
  });
});

describe('somarDias', () => {
  it('atravessa a virada de ano', () => {
    expect(somarDias('2026-12-15', 30)).toBe('2027-01-14');
  });

  it('subtrai com valor negativo', () => {
    expect(somarDias('2027-01-05', -15)).toBe('2026-12-21');
  });

  it('passa por 29 de fevereiro em ano bissexto', () => {
    expect(somarDias('2028-02-28', 1)).toBe('2028-02-29');
    expect(somarDias('2028-02-28', 2)).toBe('2028-03-01');
  });

  it('pula de 28 de fevereiro para 1 de marco em ano nao bissexto', () => {
    expect(somarDias('2027-02-28', 1)).toBe('2027-03-01');
  });

  it('recusa data invalida', () => {
    expect(() => somarDias('2027-02-30', 1)).toThrow(RangeError);
  });
});

describe('somarMeses', () => {
  it('mantem o dia do mes', () => {
    expect(somarMeses('2026-11-30', 1)).toBe('2026-12-30');
  });

  it('ajusta 31 de janeiro para o ultimo dia de fevereiro em ano nao bissexto', () => {
    expect(somarMeses('2027-01-31', 1)).toBe('2027-02-28');
  });

  it('ajusta 31 de janeiro para 29 de fevereiro em ano bissexto', () => {
    expect(somarMeses('2028-01-31', 1)).toBe('2028-02-29');
  });

  it('volta ao dia 31 quando o mes de destino o tem', () => {
    expect(somarMeses('2027-01-31', 2)).toBe('2027-03-31');
  });

  it('atravessa a virada de ano', () => {
    expect(somarMeses('2026-12-15', 6)).toBe('2027-06-15');
    expect(somarMeses('2026-11-30', 2)).toBe('2027-01-30');
  });

  it('subtrai meses com valor negativo', () => {
    expect(somarMeses('2027-03-31', -1)).toBe('2027-02-28');
    expect(somarMeses('2027-01-15', -1)).toBe('2026-12-15');
  });
});

describe('calcularDiferencaEmDias', () => {
  it('conta os dias entre duas datas', () => {
    expect(calcularDiferencaEmDias('2026-12-15', '2026-12-17')).toBe(2);
  });

  it('e negativa quando o fim vem antes', () => {
    expect(calcularDiferencaEmDias('2026-12-15', '2026-12-14')).toBe(-1);
  });

  it('conta o 29 de fevereiro em ano bissexto', () => {
    expect(calcularDiferencaEmDias('2028-02-01', '2028-03-01')).toBe(29);
    expect(calcularDiferencaEmDias('2027-02-01', '2027-03-01')).toBe(28);
  });

  it('atravessa a virada de ano', () => {
    expect(calcularDiferencaEmDias('2026-12-31', '2027-01-01')).toBe(1);
  });
});

describe('janela', () => {
  it('vai de hoje ate hoje mais N dias', () => {
    expect(criarJanela('2026-12-15', 30)).toEqual({ inicio: '2026-12-15', fim: '2027-01-14' });
  });

  it('inclui os dois limites', () => {
    const janela = criarJanela('2026-12-15', 30);
    expect(estaNaJanela('2026-12-15', janela)).toBe(true);
    expect(estaNaJanela('2027-01-14', janela)).toBe(true);
  });

  it('exclui o dia anterior e o seguinte', () => {
    const janela = criarJanela('2026-12-15', 30);
    expect(estaNaJanela('2026-12-14', janela)).toBe(false);
    expect(estaNaJanela('2027-01-15', janela)).toBe(false);
  });
});

describe('meses', () => {
  it('obtem o mes AAAA-MM de uma data', () => {
    expect(obterMes('2026-12-15')).toBe('2026-12');
  });

  it('devolve o ultimo dia do mes, com fevereiro bissexto e nao bissexto', () => {
    expect(obterUltimoDiaDoMes('2026-12')).toBe('2026-12-31');
    expect(obterUltimoDiaDoMes('2027-02')).toBe('2027-02-28');
    expect(obterUltimoDiaDoMes('2028-02')).toBe('2028-02-29');
    expect(obterUltimoDiaDoMes('2027-04')).toBe('2027-04-30');
  });

  it('recusa mes invalido', () => {
    expect(() => obterUltimoDiaDoMes('2027-13')).toThrow(RangeError);
  });
});

describe('listarOcorrenciasDoDia', () => {
  it('dia 5 com hoje em 2026-12-15 ocorre so em 2027-01-05', () => {
    expect(listarOcorrenciasDoDia(5, criarJanela('2026-12-15', 30))).toEqual(['2027-01-05']);
  });

  it('dia 20 com hoje em 2026-12-15 ocorre so em 2026-12-20', () => {
    expect(listarOcorrenciasDoDia(20, criarJanela('2026-12-15', 30))).toEqual(['2026-12-20']);
  });

  it('ocorre duas vezes quando cai no primeiro e no ultimo dia da janela', () => {
    expect(listarOcorrenciasDoDia(5, criarJanela('2027-04-05', 30))).toEqual([
      '2027-04-05',
      '2027-05-05',
    ]);
  });

  it('ocorre uma vez quando hoje e o dia seguinte ao previsto', () => {
    expect(listarOcorrenciasDoDia(5, criarJanela('2027-04-06', 30))).toEqual(['2027-05-05']);
  });

  it('dia 31 vira o ultimo dia de fevereiro em ano nao bissexto', () => {
    expect(listarOcorrenciasDoDia(31, criarJanela('2027-02-10', 30))).toEqual(['2027-02-28']);
  });

  it('dia 30 vira 29 de fevereiro em ano bissexto', () => {
    expect(listarOcorrenciasDoDia(30, criarJanela('2028-02-10', 30))).toEqual(['2028-02-29']);
  });

  it('dia 31 em dezembro ocorre no proprio dia 31', () => {
    expect(listarOcorrenciasDoDia(31, criarJanela('2026-12-15', 30))).toEqual(['2026-12-31']);
  });
});

describe('instantes', () => {
  it('R6: renovar em 2026-12-15 com 6 meses leva a 2027-06-15', () => {
    const expiraEm = somarMesesAoInstante('2026-12-15T15:00:00.000Z', 6);
    expect(expiraEm).toBe('2027-06-15T15:00:00.000Z');
    expect(converterInstanteEmData(expiraEm)).toBe('2027-06-15');
  });

  it('soma meses pelo calendario de Sao Paulo quando o UTC ja esta no dia seguinte', () => {
    const expiraEm = somarMesesAoInstante('2026-12-16T01:00:00.000Z', 6);
    expect(expiraEm).toBe('2027-06-16T01:00:00.000Z');
    expect(converterInstanteEmData(expiraEm)).toBe('2027-06-15');
  });

  it('ajusta o fim de mes ao somar meses a um instante', () => {
    expect(somarMesesAoInstante('2027-01-31T12:00:00.000Z', 1)).toBe('2027-02-28T12:00:00.000Z');
  });

  it('aceita Date ao somar meses', () => {
    expect(somarMesesAoInstante(new Date('2026-12-15T15:00:00.000Z'), 3)).toBe(
      '2027-03-15T15:00:00.000Z',
    );
  });

  it('soma dias a um instante', () => {
    expect(somarDiasAoInstante('2026-12-15T15:00:00.000Z', 7)).toBe('2026-12-22T15:00:00.000Z');
  });

  it('conta os dias ate expirar pela data de Sao Paulo', () => {
    expect(calcularDiasAteExpirar('2026-12-20T15:00:00.000Z', '2026-12-15')).toBe(5);
    expect(calcularDiasAteExpirar('2026-12-16T01:00:00.000Z', '2026-12-15')).toBe(0);
  });

  it('diz se um instante ja passou', () => {
    expect(verificarInstantePassado('2026-12-15T10:00:00.000Z', '2026-12-15T10:00:00.001Z')).toBe(
      true,
    );
    expect(verificarInstantePassado('2026-12-15T10:00:00.000Z', '2026-12-15T10:00:00.000Z')).toBe(
      false,
    );
  });
});

describe('dia do mes', () => {
  it('le o dia do mes de uma data', () => {
    expect(obterDiaDoMes('2027-01-02')).toBe(2);
    expect(obterDiaDoMes('2028-02-29')).toBe(29);
  });

  it('limita o dia do mes corrente a hoje: com hoje no dia 15, o dia 24 vira o dia 15', () => {
    expect(limitarDiaAoMesCorrente('2026-12-15', 24)).toBe('2026-12-15');
    expect(limitarDiaAoMesCorrente('2026-12-15', 6)).toBe('2026-12-06');
  });

  it('no dia 1 todo dia do mes corrente vira o dia 1', () => {
    expect(limitarDiaAoMesCorrente('2027-03-01', 31)).toBe('2027-03-01');
  });

  it('no ultimo dia de fevereiro mantem o dia que existe no mes', () => {
    expect(limitarDiaAoMesCorrente('2027-02-28', 31)).toBe('2027-02-28');
    expect(limitarDiaAoMesCorrente('2028-02-29', 29)).toBe('2028-02-29');
  });

  it('recusa dia fora de 1 a 31', () => {
    expect(() => limitarDiaAoMesCorrente('2026-12-15', 0)).toThrow(RangeError);
    expect(() => limitarDiaAoMesCorrente('2026-12-15', 32)).toThrow(RangeError);
    expect(() => limitarDiaAoMesCorrente('2026-12-15', 2.5)).toThrow(RangeError);
  });
});
