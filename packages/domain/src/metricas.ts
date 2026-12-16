import type { MetricasResposta } from './contratos/admin.js';
import type { InstituicaoResposta } from './contratos/catalogo.js';
import { calcularTaxaCategorizacaoAutomatica } from './categorizacao.js';

/**
 * `GET /admin/metricas` (R13), só contagens. `usuarios` conta todos, inclusive o administrador;
 * `conexoesPorInstituicao` lista as instituições na ordem recebida, com as conexões de qualquer
 * status e zero quando não há nenhuma; a taxa usa as transações de todos os espaços.
 */
export function montarMetricas(entrada: {
  quantidadeUsuarios: number;
  instituicoes: readonly Pick<InstituicaoResposta, 'id' | 'nome'>[];
  conexoes: readonly { instituicaoId: string }[];
  transacoes: readonly { categoriaId: string | null; categoriaManual: boolean }[];
  categoriaOutrosId: string;
}): MetricasResposta {
  const quantidades = new Map<string, number>();
  for (const { instituicaoId } of entrada.conexoes) {
    quantidades.set(instituicaoId, (quantidades.get(instituicaoId) ?? 0) + 1);
  }
  return {
    usuarios: entrada.quantidadeUsuarios,
    conexoesPorInstituicao: entrada.instituicoes.map((instituicao) => ({
      instituicaoId: instituicao.id,
      nome: instituicao.nome,
      quantidade: quantidades.get(instituicao.id) ?? 0,
    })),
    taxaCategorizacaoAutomatica: calcularTaxaCategorizacaoAutomatica(
      entrada.transacoes,
      entrada.categoriaOutrosId,
    ),
  };
}
