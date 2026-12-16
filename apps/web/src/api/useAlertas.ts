import type {
  AlertaResposta,
  ConsultaAlertas,
  MarcarAlertaRequisicao,
  Paginado,
} from '@norte/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { requisitar } from './cliente';
import { chaves } from './consultas';

const TAMANHO_MAXIMO_PAGINA = 100;

/** `GET /alertas`, paginado, do mais recente para o mais antigo. */
export function useAlertas(consulta: ConsultaAlertas = {}) {
  return useQuery({
    queryKey: [...chaves.alertas, consulta],
    queryFn: () =>
      requisitar<Paginado<AlertaResposta>>('/alertas', {
        consulta: { pagina: consulta.pagina, tamanho: consulta.tamanho },
      }),
  });
}

/**
 * Quantidade de alertas não lidos entre os 100 mais recentes, para o selo da navegação. A API não
 * tem contagem própria; um espaço tem poucos alertas, então uma página basta.
 */
export function useAlertasNaoLidos(ativo = true) {
  return useQuery({
    enabled: ativo,
    queryKey: [...chaves.alertas, { pagina: 1, tamanho: TAMANHO_MAXIMO_PAGINA }],
    queryFn: () =>
      requisitar<Paginado<AlertaResposta>>('/alertas', {
        consulta: { pagina: 1, tamanho: TAMANHO_MAXIMO_PAGINA },
      }),
    select: (pagina) => pagina.itens.filter((alerta) => !alerta.lido).length,
  });
}

/** `PATCH /alertas/{id}` */
export function useMarcarAlerta() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...corpo }: MarcarAlertaRequisicao & { id: string }) =>
      requisitar<AlertaResposta>(`/alertas/${encodeURIComponent(id)}`, {
        metodo: 'PATCH',
        corpo,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chaves.alertas }),
  });
}
