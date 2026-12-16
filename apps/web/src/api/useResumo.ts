import type { ResumoResposta } from '@norte/domain';
import { useQuery } from '@tanstack/react-query';
import { requisitar } from './cliente';
import { chaves } from './consultas';

/** `GET /resumo`: saldo consolidado, cartões, comprometido em 30 dias e livre para gastar. */
export function useResumo() {
  return useQuery({
    queryKey: chaves.resumo,
    queryFn: () => requisitar<ResumoResposta>('/resumo'),
  });
}
