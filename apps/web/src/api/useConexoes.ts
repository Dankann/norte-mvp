import type {
  ConexaoResposta,
  CriarConexaoRequisicao,
  RenovarConexaoRequisicao,
} from '@norte/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { requisitar } from './cliente';
import { chaves, invalidarDadosFinanceiros } from './consultas';

/** `GET /conexoes` */
export function useConexoes() {
  return useQuery({
    queryKey: chaves.conexoes,
    queryFn: () => requisitar<ConexaoResposta[]>('/conexoes'),
  });
}

function useInvalidarAposConexao() {
  const queryClient = useQueryClient();
  return () =>
    invalidarDadosFinanceiros(queryClient, chaves.conexoes, chaves.contas, chaves.transacoes);
}

/** `POST /conexoes` */
export function useConectar() {
  const invalidar = useInvalidarAposConexao();
  return useMutation({
    mutationFn: (corpo: CriarConexaoRequisicao) =>
      requisitar<ConexaoResposta>('/conexoes', { metodo: 'POST', corpo }),
    onSuccess: invalidar,
  });
}

/** `POST /conexoes/{id}/sincronizar` */
export function useSincronizar() {
  const invalidar = useInvalidarAposConexao();
  return useMutation({
    mutationFn: (id: string) =>
      requisitar<ConexaoResposta>(`/conexoes/${encodeURIComponent(id)}/sincronizar`, {
        metodo: 'POST',
      }),
    onSuccess: invalidar,
  });
}

/** `POST /conexoes/{id}/renovar` */
export function useRenovar() {
  const invalidar = useInvalidarAposConexao();
  return useMutation({
    mutationFn: ({ id, ...corpo }: RenovarConexaoRequisicao & { id: string }) =>
      requisitar<ConexaoResposta>(`/conexoes/${encodeURIComponent(id)}/renovar`, {
        metodo: 'POST',
        corpo,
      }),
    onSuccess: invalidar,
  });
}

/** `DELETE /conexoes/{id}`: revoga o consentimento (R5). */
export function useRevogar() {
  const invalidar = useInvalidarAposConexao();
  return useMutation({
    mutationFn: (id: string) =>
      requisitar<void>(`/conexoes/${encodeURIComponent(id)}`, { metodo: 'DELETE' }),
    onSuccess: invalidar,
  });
}
