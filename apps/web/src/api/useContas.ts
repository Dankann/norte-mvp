import type { ContaResposta } from '@norte/domain';
import { useQuery } from '@tanstack/react-query';
import { requisitar } from './cliente';
import { chaves } from './consultas';

/** `GET /contas` */
export function useContas() {
  return useQuery({
    queryKey: chaves.contas,
    queryFn: () => requisitar<ContaResposta[]>('/contas'),
  });
}
