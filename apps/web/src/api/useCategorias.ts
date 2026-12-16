import type { CategoriaResposta } from '@norte/domain';
import { useQuery } from '@tanstack/react-query';
import { requisitar } from './cliente';
import { chaves } from './consultas';

/** `GET /categorias` */
export function useCategorias() {
  return useQuery({
    queryKey: chaves.categorias,
    queryFn: () => requisitar<CategoriaResposta[]>('/categorias'),
  });
}
