import { describe, expect, it } from 'vitest';
import { montarMetricas } from './metricas.js';

describe('montarMetricas', () => {
  it('conta as conexões de qualquer status por instituição e lista as que não têm nenhuma', () => {
    const metricas = montarMetricas({
      quantidadeUsuarios: 5,
      instituicoes: [
        { id: 'a', nome: 'Banco Solário' },
        { id: 'b', nome: 'Carteira Trocado' },
      ],
      conexoes: [{ instituicaoId: 'a' }, { instituicaoId: 'a' }],
      transacoes: [],
      categoriaOutrosId: 'outros',
    });
    expect(metricas).toEqual({
      usuarios: 5,
      conexoesPorInstituicao: [
        { instituicaoId: 'a', nome: 'Banco Solário', quantidade: 2 },
        { instituicaoId: 'b', nome: 'Carteira Trocado', quantidade: 0 },
      ],
      taxaCategorizacaoAutomatica: 0,
    });
  });

  it('usa a taxa de categorização automática da R13', () => {
    const transacoes = [
      ...Array.from({ length: 150 }, () => ({ categoriaId: 'mercado', categoriaManual: false })),
      ...Array.from({ length: 20 }, () => ({ categoriaId: 'mercado', categoriaManual: true })),
      ...Array.from({ length: 30 }, () => ({ categoriaId: 'outros', categoriaManual: false })),
    ];
    const metricas = montarMetricas({
      quantidadeUsuarios: 1,
      instituicoes: [],
      conexoes: [],
      transacoes,
      categoriaOutrosId: 'outros',
    });
    expect(metricas.taxaCategorizacaoAutomatica).toBe(75);
  });
});
