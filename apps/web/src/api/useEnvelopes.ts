import type {
  AlterarEnvelopeRequisicao,
  CriarEnvelopeRequisicao,
  EnvelopeResposta,
  Mes,
} from '@norte/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { requisitar } from './cliente';
import { chaves, invalidarDadosFinanceiros } from './consultas';

/** `GET /envelopes?mes=`. Sem `mes`, a API usa o mês corrente. */
export function useEnvelopes(mes?: Mes) {
  return useQuery({
    queryKey: [...chaves.envelopes, mes ?? null],
    queryFn: () => requisitar<EnvelopeResposta[]>('/envelopes', { consulta: { mes } }),
  });
}

/** `POST /envelopes` */
export function useCriarEnvelope() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (corpo: CriarEnvelopeRequisicao) =>
      requisitar<EnvelopeResposta>('/envelopes', { metodo: 'POST', corpo }),
    onSuccess: () => invalidarDadosFinanceiros(queryClient),
  });
}

/** `PATCH /envelopes/{id}`: altera o limite. */
export function useAlterarEnvelope() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...corpo }: AlterarEnvelopeRequisicao & { id: string }) =>
      requisitar<EnvelopeResposta>(`/envelopes/${encodeURIComponent(id)}`, {
        metodo: 'PATCH',
        corpo,
      }),
    onSuccess: () => invalidarDadosFinanceiros(queryClient),
  });
}

/** `DELETE /envelopes/{id}`: apaga o envelope e os alertas dele. */
export function useExcluirEnvelope() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      requisitar<void>(`/envelopes/${encodeURIComponent(id)}`, { metodo: 'DELETE' }),
    onSuccess: () => invalidarDadosFinanceiros(queryClient),
  });
}
