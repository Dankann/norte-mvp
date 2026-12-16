import {
  obterHoje,
  type ConsultaAuditoria,
  type FormatoExportacao,
  type Paginado,
  type RegistroAuditoriaResposta,
} from '@norte/domain';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { baixarArquivo, requisitar } from './cliente';
import { chaves } from './consultas';
import { apagarToken } from './sessao';

/** `GET /privacidade/auditoria`, paginado, do mais recente para o mais antigo. */
export function useAuditoria(consulta: ConsultaAuditoria = {}) {
  return useQuery({
    queryKey: [...chaves.auditoria, consulta],
    queryFn: () =>
      requisitar<Paginado<RegistroAuditoriaResposta>>('/privacidade/auditoria', {
        consulta: { pagina: consulta.pagina, tamanho: consulta.tamanho },
      }),
    placeholderData: keepPreviousData,
  });
}

/** `GET /privacidade/exportacao?formato=`: baixa o arquivo JSON ou CSV. */
export function useExportar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (formato: FormatoExportacao) =>
      baixarArquivo('/privacidade/exportacao', `norte-exportacao-${obterHoje()}.${formato}`, {
        formato,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chaves.auditoria }),
  });
}

/** `DELETE /me`: exclui a conta (R15) e encerra a sessão. */
export function useExcluirConta() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => requisitar<void>('/me', { metodo: 'DELETE' }),
    onSuccess: () => {
      apagarToken();
      queryClient.clear();
    },
  });
}
