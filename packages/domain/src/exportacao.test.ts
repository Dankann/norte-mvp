import { describe, expect, it } from 'vitest';
import type { TransacaoResposta } from './contratos/transacoes.js';
import { gerarCsvTransacoes, TIPO_CONTEUDO_CSV } from './exportacao.js';

const base: TransacaoResposta = {
  id: 't1',
  contaId: 'c1',
  conta: 'Conta Solário',
  instituicaoId: 'i1',
  instituicao: 'Banco Solário',
  categoriaId: 'k1',
  categoria: 'Alimentação',
  faturaId: null,
  compraId: null,
  idExterno: 'x1',
  data: '2026-12-06',
  descricao: 'Restaurante Sabor',
  valorCentavos: 15000,
  tipo: 'SAIDA',
  parcelaAtual: null,
  parcelasTotal: null,
  categoriaManual: false,
};

describe('exportacao em CSV', () => {
  it('traz uma transacao por linha com instituicao, conta e categoria', () => {
    expect(gerarCsvTransacoes([base])).toBe(
      'data,descricao,tipo,valor,categoria,conta,instituicao\r\n' +
        '2026-12-06,Restaurante Sabor,SAIDA,150.00,Alimentação,Conta Solário,Banco Solário',
    );
  });

  it('protege campos com virgula e aspas', () => {
    const linha = gerarCsvTransacoes([{ ...base, descricao: 'Loja "Boa", centro' }]).split(
      '\r\n',
    )[1];
    expect(linha).toBe(
      '2026-12-06,"Loja ""Boa"", centro",SAIDA,150.00,Alimentação,Conta Solário,Banco Solário',
    );
  });

  it('sem categoria deixa o campo vazio e sem transacoes traz so o cabecalho', () => {
    expect(
      gerarCsvTransacoes([{ ...base, categoria: null }]).endsWith(
        '150.00,,Conta Solário,Banco Solário',
      ),
    ).toBe(true);
    expect(gerarCsvTransacoes([])).toBe('data,descricao,tipo,valor,categoria,conta,instituicao');
  });

  it('declara o tipo de conteudo em UTF-8', () => {
    expect(TIPO_CONTEUDO_CSV).toBe('text/csv; charset=utf-8');
  });
});
