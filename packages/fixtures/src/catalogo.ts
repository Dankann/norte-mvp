import type { RegraEntrada, TipoInstituicao } from '@norte/domain';

export const CHAVES_INSTITUICAO = ['solario', 'timbira', 'trocado', 'cumeeira'] as const;
export type ChaveInstituicao = (typeof CHAVES_INSTITUICAO)[number];

export interface InstituicaoCatalogo {
  id: string;
  /** Nome curto com que os arquivos de `instituicoes/` apontam a instituição. */
  chave: ChaveInstituicao;
  nome: string;
  tipo: TipoInstituicao;
  ativa: boolean;
}

export const INSTITUICAO_IDS = {
  solario: '10000000-0000-4000-8000-000000000001',
  timbira: '10000000-0000-4000-8000-000000000002',
  trocado: '10000000-0000-4000-8000-000000000003',
  cumeeira: '10000000-0000-4000-8000-000000000004',
} as const satisfies Record<ChaveInstituicao, string>;

export const INSTITUICOES: readonly InstituicaoCatalogo[] = [
  {
    id: INSTITUICAO_IDS.solario,
    chave: 'solario',
    nome: 'Banco Solário',
    tipo: 'BANCO',
    ativa: true,
  },
  {
    id: INSTITUICAO_IDS.timbira,
    chave: 'timbira',
    nome: 'Banco Timbira',
    tipo: 'BANCO',
    ativa: true,
  },
  {
    id: INSTITUICAO_IDS.trocado,
    chave: 'trocado',
    nome: 'Carteira Trocado',
    tipo: 'CARTEIRA',
    ativa: true,
  },
  {
    id: INSTITUICAO_IDS.cumeeira,
    chave: 'cumeeira',
    nome: 'Corretora Cumeeira',
    tipo: 'CORRETORA',
    ativa: true,
  },
];

export const CHAVES_CATEGORIA = [
  'alimentacao',
  'mercado',
  'transporte',
  'moradia',
  'saude',
  'lazer',
  'assinaturas',
  'compras',
  'educacao',
  'investimentos',
  'transferencias',
  'outros',
] as const;
export type ChaveCategoria = (typeof CHAVES_CATEGORIA)[number];

export interface CategoriaCatalogo {
  id: string;
  chave: ChaveCategoria;
  nome: string;
}

export const CATEGORIA_IDS = {
  alimentacao: '20000000-0000-4000-8000-000000000001',
  mercado: '20000000-0000-4000-8000-000000000002',
  transporte: '20000000-0000-4000-8000-000000000003',
  moradia: '20000000-0000-4000-8000-000000000004',
  saude: '20000000-0000-4000-8000-000000000005',
  lazer: '20000000-0000-4000-8000-000000000006',
  assinaturas: '20000000-0000-4000-8000-000000000007',
  compras: '20000000-0000-4000-8000-000000000008',
  educacao: '20000000-0000-4000-8000-000000000009',
  investimentos: '20000000-0000-4000-8000-000000000010',
  transferencias: '20000000-0000-4000-8000-000000000011',
  outros: '20000000-0000-4000-8000-000000000012',
} as const satisfies Record<ChaveCategoria, string>;

export const CATEGORIA_OUTROS_ID = CATEGORIA_IDS.outros;

const NOMES_CATEGORIA: Record<ChaveCategoria, string> = {
  alimentacao: 'Alimentação',
  mercado: 'Mercado',
  transporte: 'Transporte',
  moradia: 'Moradia',
  saude: 'Saúde',
  lazer: 'Lazer',
  assinaturas: 'Assinaturas',
  compras: 'Compras',
  educacao: 'Educação',
  investimentos: 'Investimentos',
  transferencias: 'Transferências',
  outros: 'Outros',
};

export const CATEGORIAS: readonly CategoriaCatalogo[] = CHAVES_CATEGORIA.map((chave) => ({
  id: CATEGORIA_IDS[chave],
  chave,
  nome: NOMES_CATEGORIA[chave],
}));

// "Outros" não tem regra: pela R7 ela é a categoria de quem não casa com nenhuma regra.
const PADROES_POR_CATEGORIA: readonly [Exclude<ChaveCategoria, 'outros'>, readonly string[]][] = [
  ['alimentacao', ['restaurante', 'lanchonete', 'pizzaria']],
  ['mercado', ['mercado', 'hortifruti', 'açougue']],
  ['transporte', ['combustível', 'estacionamento', 'corrida app', 'pedágio']],
  ['moradia', ['aluguel', 'condomínio', 'energia elétrica', 'água e esgoto']],
  ['saude', ['farmácia', 'drogaria', 'consulta', 'academia']],
  ['lazer', ['cinema', 'teatro', 'ingresso', 'parque']],
  ['assinaturas', ['streaming', 'música', 'guarda nuvem', 'internet']],
  ['compras', ['notebook', 'geladeira', 'sofá', 'celular', 'bicicleta', 'loja']],
  ['educacao', ['curso', 'livraria', 'escola']],
  ['investimentos', ['aplicação', 'aporte', 'rendimento']],
  ['transferencias', ['pix', 'transferência', 'salário']],
];

/** `ordem` é a dezena da categoria, na ordem da lista, mais a posição do padrão dentro dela. */
export const REGRAS_CATEGORIZACAO: readonly RegraEntrada[] = PADROES_POR_CATEGORIA.flatMap(
  ([categoria, padroes], indiceCategoria) =>
    padroes.map((padraoDescricao, indicePadrao) => {
      const ordem = (indiceCategoria + 1) * 10 + indicePadrao;
      return {
        id: `21000000-0000-4000-8000-${String(ordem).padStart(12, '0')}`,
        categoriaId: CATEGORIA_IDS[categoria],
        padraoDescricao,
        ordem,
      };
    }),
);

export function obterInstituicao(instituicaoId: string): InstituicaoCatalogo | undefined {
  return INSTITUICOES.find((instituicao) => instituicao.id === instituicaoId);
}

export function obterInstituicaoPorChave(chave: ChaveInstituicao): InstituicaoCatalogo {
  const instituicao = INSTITUICOES.find((item) => item.chave === chave);
  if (!instituicao) {
    throw new Error(`Instituição fora do catálogo: ${chave}`);
  }
  return instituicao;
}

export function obterCategoria(categoriaId: string): CategoriaCatalogo | undefined {
  return CATEGORIAS.find((categoria) => categoria.id === categoriaId);
}
