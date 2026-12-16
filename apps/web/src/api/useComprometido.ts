import type { ComprometidoResposta } from '@norte/domain';
import { useQuery } from '@tanstack/react-query';
import { requisitar } from './cliente';
import { chaves } from './consultas';

/** `GET /comprometido?dias=`. Sem `dias`, a API usa 30. */
export function useComprometido(dias?: number) {
  return useQuery({
    queryKey: [...chaves.comprometido, dias ?? null],
    queryFn: () => requisitar<ComprometidoResposta>('/comprometido', { consulta: { dias } }),
  });
}
