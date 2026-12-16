import { describe, expect, it } from 'vitest';
import {
  CATEGORIA_IDS,
  CATEGORIA_OUTROS_ID,
  CATEGORIAS,
  INSTITUICOES,
  REGRAS_CATEGORIZACAO,
  obterInstituicao,
  obterInstituicaoPorChave,
} from './catalogo.js';
import { ENVELOPES_DE_CENARIO, ESPACOS, MEMBROS, USUARIOS } from './usuarios.js';

const PADRAO_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('catalogo', () => {
  it('tem as quatro instituicoes ficticias com o tipo de business-rules.md', () => {
    expect(INSTITUICOES.map((instituicao) => [instituicao.nome, instituicao.tipo])).toEqual([
      ['Banco Solário', 'BANCO'],
      ['Banco Timbira', 'BANCO'],
      ['Carteira Trocado', 'CARTEIRA'],
      ['Corretora Cumeeira', 'CORRETORA'],
    ]);
    expect(INSTITUICOES.every((instituicao) => instituicao.ativa)).toBe(true);
  });

  it('tem as doze categorias padrao', () => {
    expect(CATEGORIAS.map((categoria) => categoria.nome)).toEqual([
      'Alimentação',
      'Mercado',
      'Transporte',
      'Moradia',
      'Saúde',
      'Lazer',
      'Assinaturas',
      'Compras',
      'Educação',
      'Investimentos',
      'Transferências',
      'Outros',
    ]);
    expect(CATEGORIA_OUTROS_ID).toBe(CATEGORIA_IDS.outros);
  });

  it('tem ao menos uma regra para cada categoria fora de Outros, que fica para quem nao casa com nenhuma', () => {
    for (const categoria of CATEGORIAS) {
      const regras = REGRAS_CATEGORIZACAO.filter((regra) => regra.categoriaId === categoria.id);
      if (categoria.id === CATEGORIA_OUTROS_ID) {
        expect(regras, categoria.nome).toEqual([]);
      } else {
        expect(regras.length, categoria.nome).toBeGreaterThan(0);
      }
    }
  });

  it('as regras tem ordem e padrao unicos', () => {
    const ordens = REGRAS_CATEGORIZACAO.map((regra) => regra.ordem);
    const padroes = REGRAS_CATEGORIZACAO.map((regra) => regra.padraoDescricao);
    expect(new Set(ordens).size).toBe(ordens.length);
    expect(new Set(padroes).size).toBe(padroes.length);
  });

  it('acha a instituicao pelo id e pela chave', () => {
    expect(obterInstituicao(INSTITUICOES[1]?.id ?? '')?.nome).toBe('Banco Timbira');
    expect(obterInstituicao('inexistente')).toBeUndefined();
    expect(obterInstituicaoPorChave('cumeeira').nome).toBe('Corretora Cumeeira');
  });
});

describe('usuarios e espacos de demonstracao', () => {
  it('tem os cinco usuarios com os e-mails de business-rules.md e senha de ao menos 8 caracteres', () => {
    expect(USUARIOS.map((usuario) => [usuario.nome, usuario.email, usuario.papelSistema])).toEqual([
      ['Camila Duarte', 'camila@norte.example', 'USUARIO'],
      ['Rodrigo Pires', 'rodrigo@norte.example', 'USUARIO'],
      ['Letícia Pires', 'leticia@norte.example', 'USUARIO'],
      ['Marcos Leal', 'marcos@norte.example', 'USUARIO'],
      ['Admin Norte', 'admin@norte.example', 'ADMIN'],
    ]);
    expect(USUARIOS.every((usuario) => usuario.senhaDemonstracao.length >= 8)).toBe(true);
  });

  it('tem os tres espacos com os planos e os membros de business-rules.md', () => {
    const nomeDoUsuario = (id: string) => USUARIOS.find((usuario) => usuario.id === id)?.nome;
    const nomeDoEspaco = (id: string) => ESPACOS.find((espaco) => espaco.id === id)?.nome;
    expect(ESPACOS.map((espaco) => [espaco.nome, espaco.plano])).toEqual([
      ['Espaço de Camila', 'NORTE_PLUS'],
      ['Espaço de Rodrigo', 'NORTE_PLUS'],
      ['Espaço de Marcos', 'FREE'],
    ]);
    expect(
      MEMBROS.map((membro) => [
        nomeDoEspaco(membro.espacoId),
        nomeDoUsuario(membro.usuarioId),
        membro.papel,
      ]),
    ).toEqual([
      ['Espaço de Camila', 'Camila Duarte', 'TITULAR'],
      ['Espaço de Rodrigo', 'Rodrigo Pires', 'TITULAR'],
      ['Espaço de Rodrigo', 'Letícia Pires', 'SEGUNDO_TITULAR'],
      ['Espaço de Marcos', 'Marcos Leal', 'TITULAR'],
    ]);
  });

  it('tem os envelopes de Alimentacao da Camila (R$ 800,00) e de Mercado do Rodrigo (R$ 1.200,00)', () => {
    expect(
      ENVELOPES_DE_CENARIO.map((envelope) => [
        envelope.espacoId,
        envelope.categoriaId,
        envelope.limiteCentavos,
      ]),
    ).toEqual([
      [ESPACOS[0]?.id, CATEGORIA_IDS.alimentacao, 80000],
      [ESPACOS[1]?.id, CATEGORIA_IDS.mercado, 120000],
    ]);
  });

  it('usa ids fixos em formato uuid, sem repeticao', () => {
    const ids = [
      ...INSTITUICOES,
      ...CATEGORIAS,
      ...REGRAS_CATEGORIZACAO,
      ...USUARIOS,
      ...ESPACOS,
      ...ENVELOPES_DE_CENARIO,
    ].map((item) => item.id);
    expect(ids.every((id) => PADRAO_UUID.test(id))).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
