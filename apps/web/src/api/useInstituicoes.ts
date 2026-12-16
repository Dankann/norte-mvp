import type { InstituicaoResposta } from '@norte/domain';
import { useQuery } from '@tanstack/react-query';
import { requisitar } from './cliente';
import { chaves } from './consultas';

/** `GET /instituicoes`: catálogo de instituições ativas. */
export function useInstituicoes() {
  return useQuery({
    queryKey: chaves.instituicoes,
    queryFn: () => requisitar<InstituicaoResposta[]>('/instituicoes'),
  });
}
