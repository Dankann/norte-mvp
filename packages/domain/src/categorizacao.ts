export const NOME_CATEGORIA_OUTROS = 'Outros';

export interface RegraEntrada {
  id: string;
  categoriaId: string;
  padraoDescricao: string;
  ordem: number;
}

/** Tira acentos e caixa: "FARMÁCIA" e "farmacia" ficam iguais. */
export function normalizarTexto(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** R7: a regra casa quando o padrão está contido na descrição. Entre várias, vence a menor `ordem`. */
export function encontrarRegra(
  descricao: string,
  regras: readonly RegraEntrada[],
): RegraEntrada | null {
  const alvo = normalizarTexto(descricao);
  const casadas = regras
    .filter((regra) => alvo.includes(normalizarTexto(regra.padraoDescricao)))
    // Ordem igual não tem regra definida; o id deixa o resultado igual na API e no MSW.
    .sort((a, b) => a.ordem - b.ordem || a.id.localeCompare(b.id));
  return casadas[0] ?? null;
}

/** Categoria automática da descrição. Sem regra que case, é "Outros". */
export function categorizarDescricao(
  descricao: string,
  regras: readonly RegraEntrada[],
  categoriaOutrosId: string,
): string {
  return encontrarRegra(descricao, regras)?.categoriaId ?? categoriaOutrosId;
}

/** Categoria a gravar na importação: uma categoria manual nunca é trocada. */
export function definirCategoriaNaImportacao(
  transacao: { descricao: string; categoriaId: string | null; categoriaManual: boolean },
  regras: readonly RegraEntrada[],
  categoriaOutrosId: string,
): string | null {
  if (transacao.categoriaManual) {
    return transacao.categoriaId;
  }
  return categorizarDescricao(transacao.descricao, regras, categoriaOutrosId);
}

/**
 * R13: transações fora de "Outros" e sem reclassificação manual, sobre o total. Devolve o
 * percentual inteiro, truncado para baixo, e zero quando não há transação.
 */
export function calcularTaxaCategorizacaoAutomatica(
  transacoes: readonly { categoriaId: string | null; categoriaManual: boolean }[],
  categoriaOutrosId: string,
): number {
  if (transacoes.length === 0) {
    return 0;
  }
  const automaticas = transacoes.filter(
    (transacao) =>
      !transacao.categoriaManual &&
      transacao.categoriaId !== null &&
      transacao.categoriaId !== categoriaOutrosId,
  ).length;
  const numerador = automaticas * 100;
  return (numerador - (numerador % transacoes.length)) / transacoes.length;
}
