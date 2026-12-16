import { describe, expect, it } from 'vitest';
import {
  calcularTaxaCategorizacaoAutomatica,
  categorizarDescricao,
  definirCategoriaNaImportacao,
  encontrarRegra,
  NOME_CATEGORIA_OUTROS,
  normalizarTexto,
  type RegraEntrada,
} from './categorizacao.js';

const OUTROS = 'outros';
const REGRAS: RegraEntrada[] = [
  { id: 'r-pago', categoriaId: 'transferencias', padraoDescricao: 'pago', ordem: 20 },
  { id: 'r-mercado', categoriaId: 'mercado', padraoDescricao: 'mercado', ordem: 10 },
  { id: 'r-farmacia', categoriaId: 'saude', padraoDescricao: 'farmacia', ordem: 30 },
];

describe('R7: categorizacao', () => {
  it('"MERCADO PAGO*LOJA" casa com as duas regras e fica em Mercado, de menor ordem', () => {
    expect(categorizarDescricao('MERCADO PAGO*LOJA', REGRAS, OUTROS)).toBe('mercado');
  });

  it('"Padaria Pão Quente" nao casa com nenhuma regra e fica em Outros', () => {
    expect(categorizarDescricao('Padaria Pão Quente', REGRAS, OUTROS)).toBe(OUTROS);
  });

  it('o padrao "farmacia" casa com "FARMÁCIA CENTRAL", sem acento nem caixa', () => {
    expect(categorizarDescricao('FARMÁCIA CENTRAL', REGRAS, OUTROS)).toBe('saude');
  });

  it('padrao com acento casa com descricao sem acento', () => {
    const regras = [{ id: 'r', categoriaId: 'saude', padraoDescricao: 'Farmácia', ordem: 1 }];
    expect(categorizarDescricao('farmacia popular', regras, OUTROS)).toBe('saude');
  });

  it('com ordem igual, o desempate e pelo id', () => {
    const regras = [
      { id: 'b', categoriaId: 'b', padraoDescricao: 'loja', ordem: 1 },
      { id: 'a', categoriaId: 'a', padraoDescricao: 'loja', ordem: 1 },
    ];
    expect(encontrarRegra('LOJA', regras)?.id).toBe('a');
  });

  it('sem regra que case, encontrarRegra devolve nulo', () => {
    expect(encontrarRegra('Padaria', REGRAS)).toBeNull();
  });

  it('a categoria Outros se chama Outros', () => {
    expect(NOME_CATEGORIA_OUTROS).toBe('Outros');
  });

  it('normaliza acentos, cedilha e caixa', () => {
    expect(normalizarTexto('FARMÁCIA Ação Pão')).toBe('farmacia acao pao');
  });
});

describe('R7: categoria manual', () => {
  it('transacao com categoria manual nunca tem a categoria trocada', () => {
    expect(
      definirCategoriaNaImportacao(
        { descricao: 'MERCADO PAGO*LOJA', categoriaId: 'lazer', categoriaManual: true },
        REGRAS,
        OUTROS,
      ),
    ).toBe('lazer');
  });

  it('transacao sem categoria manual recebe a categoria da regra', () => {
    expect(
      definirCategoriaNaImportacao(
        { descricao: 'MERCADO PAGO*LOJA', categoriaId: null, categoriaManual: false },
        REGRAS,
        OUTROS,
      ),
    ).toBe('mercado');
  });
});

describe('R13: taxa de categorizacao automatica', () => {
  it('150 por regra, 20 reclassificadas a mao e 30 em Outros, de 200, dao 75%', () => {
    const transacoes = [
      ...Array.from({ length: 150 }, () => ({ categoriaId: 'mercado', categoriaManual: false })),
      ...Array.from({ length: 20 }, () => ({ categoriaId: 'lazer', categoriaManual: true })),
      ...Array.from({ length: 30 }, () => ({ categoriaId: OUTROS, categoriaManual: false })),
    ];
    expect(calcularTaxaCategorizacaoAutomatica(transacoes, OUTROS)).toBe(75);
  });

  it('trunca para baixo e da zero sem transacoes', () => {
    const transacoes = [
      { categoriaId: 'mercado', categoriaManual: false },
      { categoriaId: 'mercado', categoriaManual: false },
      { categoriaId: OUTROS, categoriaManual: false },
    ];
    expect(calcularTaxaCategorizacaoAutomatica(transacoes, OUTROS)).toBe(66);
    expect(calcularTaxaCategorizacaoAutomatica([], OUTROS)).toBe(0);
  });
});
