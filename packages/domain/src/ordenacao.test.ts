import { describe, expect, it } from 'vitest';
import {
  compararTextos,
  ordenarAlertas,
  ordenarAuditoria,
  ordenarConvites,
  ordenarMembros,
  ordenarConexoes,
  ordenarContas,
  ordenarEnvelopes,
  ordenarPorCriadoEmDesc,
  ordenarPorNome,
  ordenarRegras,
  ordenarTransacoes,
} from './ordenacao.js';

describe('ordenacao das listas', () => {
  it('transacoes por data decrescente e depois id', () => {
    const itens = [
      { id: 'b', data: '2026-12-01' },
      { id: 'a', data: '2026-12-01' },
      { id: 'c', data: '2026-12-10' },
    ];
    expect(ordenarTransacoes(itens).map((item) => item.id)).toEqual(['c', 'a', 'b']);
  });

  it('alertas e auditoria pelo mais recente', () => {
    const itens = [
      { criadoEm: '2026-12-01T10:00:00.000Z' },
      { criadoEm: '2026-12-15T10:00:00.000Z' },
    ];
    expect(ordenarPorCriadoEmDesc(itens)[0]?.criadoEm).toBe('2026-12-15T10:00:00.000Z');
  });

  it('conexoes pelo consentimento mais recente', () => {
    const itens = [
      { consentidoEm: '2026-06-01T10:00:00.000Z' },
      { consentidoEm: '2026-12-01T10:00:00.000Z' },
    ];
    expect(ordenarConexoes(itens)[0]?.consentidoEm).toBe('2026-12-01T10:00:00.000Z');
  });

  it('contas por apelido e envelopes por categoria, com acento no lugar certo', () => {
    expect(
      ordenarContas([{ apelido: 'Poupança Solário' }, { apelido: 'Cartão Solário' }]).map(
        (c) => c.apelido,
      ),
    ).toEqual(['Cartão Solário', 'Poupança Solário']);
    expect(
      ordenarEnvelopes([{ categoria: 'Mercado' }, { categoria: 'Alimentação' }]).map(
        (e) => e.categoria,
      ),
    ).toEqual(['Alimentação', 'Mercado']);
  });

  it('regras por ordem', () => {
    expect(ordenarRegras([{ ordem: 20 }, { ordem: 10 }]).map((regra) => regra.ordem)).toEqual([
      10, 20,
    ]);
  });

  it('instituicoes, categorias e usuarios por nome', () => {
    expect(
      ordenarPorNome([{ nome: 'Saúde' }, { nome: 'Educação' }, { nome: 'Assinaturas' }]).map(
        (item) => item.nome,
      ),
    ).toEqual(['Assinaturas', 'Educação', 'Saúde']);
  });

  it('compara textos em portugues sem jogar acentuadas para o fim', () => {
    expect(compararTextos('Énio', 'Fábio')).toBeLessThan(0);
  });

  it('nao altera a lista recebida', () => {
    const itens = [{ ordem: 2 }, { ordem: 1 }];
    ordenarRegras(itens);
    expect(itens.map((item) => item.ordem)).toEqual([2, 1]);
  });
});

describe('ordenacao das listas do espaco, dos alertas e da auditoria', () => {
  it('alertas de um mesmo instante ficam pela chave, depois do mais recente', () => {
    const itens = [
      { chave: 'FATURA:1', criadoEm: '2026-12-15T10:00:00.000Z' },
      { chave: 'ENVELOPE:1', criadoEm: '2026-12-15T10:00:00.000Z' },
      { chave: 'VENCIMENTO:1', criadoEm: '2026-12-16T10:00:00.000Z' },
    ];
    expect(ordenarAlertas(itens).map((item) => item.chave)).toEqual([
      'VENCIMENTO:1',
      'ENVELOPE:1',
      'FATURA:1',
    ]);
  });

  it('auditoria de um mesmo instante fica pelo id, depois do mais recente', () => {
    const itens = [
      { id: 'b', criadoEm: '2026-12-15T10:00:00.000Z' },
      { id: 'a', criadoEm: '2026-12-15T10:00:00.000Z' },
      { id: 'c', criadoEm: '2026-12-16T10:00:00.000Z' },
    ];
    expect(ordenarAuditoria(itens).map((item) => item.id)).toEqual(['c', 'a', 'b']);
  });

  it('membros com o titular primeiro e depois por nome', () => {
    const itens = [
      { nome: 'Ana', papel: 'SEGUNDO_TITULAR' as const },
      { nome: 'Rodrigo Pires', papel: 'TITULAR' as const },
      { nome: 'Érica', papel: 'SEGUNDO_TITULAR' as const },
    ];
    expect(ordenarMembros(itens).map((item) => item.nome)).toEqual([
      'Rodrigo Pires',
      'Ana',
      'Érica',
    ]);
  });

  it('convites pelo mais recente e depois pelo id', () => {
    const itens = [
      { id: 'b', expiraEm: '2026-12-22T10:00:00.000Z' },
      { id: 'c', expiraEm: '2026-12-29T10:00:00.000Z' },
      { id: 'a', expiraEm: '2026-12-22T10:00:00.000Z' },
    ];
    expect(ordenarConvites(itens).map((item) => item.id)).toEqual(['c', 'a', 'b']);
  });
});
