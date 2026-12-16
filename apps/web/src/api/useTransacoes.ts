import type {
  ConsultaTransacoes,
  Paginado,
  ReclassificarTransacaoRequisicao,
  TransacaoResposta,
} from '@norte/domain';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { requisitar } from './cliente';
import { chaves, invalidarDadosFinanceiros } from './consultas';

/** `GET /transacoes` com os filtros `conta`, `categoria`, `de`, `ate`, `q`, `pagina` e `tamanho`. */
export function useTransacoes(consulta: ConsultaTransacoes = {}) {
  return useQuery({
    queryKey: [...chaves.transacoes, consulta],
    queryFn: () =>
      requisitar<Paginado<TransacaoResposta>>('/transacoes', {
        consulta: {
          conta: consulta.conta,
          categoria: consulta.categoria,
          de: consulta.de,
          ate: consulta.ate,
          q: consulta.q,
          pagina: consulta.pagina,
          tamanho: consulta.tamanho,
        },
      }),
    placeholderData: keepPreviousData,
  });
}

/** `PATCH /transacoes/{id}`: reclassifica a categoria (R7). */
export function useReclassificar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...corpo }: ReclassificarTransacaoRequisicao & { id: string }) =>
      requisitar<TransacaoResposta>(`/transacoes/${encodeURIComponent(id)}`, {
        metodo: 'PATCH',
        corpo,
      }),
    onSuccess: () => invalidarDadosFinanceiros(queryClient, chaves.transacoes),
  });
}
