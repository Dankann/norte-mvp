import type {
  AlterarCategoriaRequisicao,
  AlterarInstituicaoRequisicao,
  AlterarUsuarioAdminRequisicao,
  CategoriaResposta,
  ConsultaUsuariosAdmin,
  CriarCategoriaRequisicao,
  CriarInstituicaoRequisicao,
  CriarRegraCategorizacaoRequisicao,
  InstituicaoResposta,
  MetricasResposta,
  Paginado,
  RegraCategorizacaoResposta,
  UsuarioAdminResposta,
} from '@norte/domain';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { requisitar } from './cliente';
import { chaves } from './consultas';

const chavesAdmin = {
  instituicoes: [...chaves.admin, 'instituicoes'],
  categorias: [...chaves.admin, 'categorias'],
  regras: [...chaves.admin, 'regras-categorizacao'],
  usuarios: [...chaves.admin, 'usuarios'],
  metricas: [...chaves.admin, 'metricas'],
} as const;

/** `GET /admin/instituicoes`: todas, ativas ou não. */
export function useAdminInstituicoes() {
  return useQuery({
    queryKey: chavesAdmin.instituicoes,
    queryFn: () => requisitar<InstituicaoResposta[]>('/admin/instituicoes'),
  });
}

function useInvalidarInstituicoes() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: chavesAdmin.instituicoes }),
      queryClient.invalidateQueries({ queryKey: chaves.instituicoes }),
      queryClient.invalidateQueries({ queryKey: chavesAdmin.metricas }),
    ]);
}

/** `POST /admin/instituicoes` */
export function useCriarInstituicao() {
  const invalidar = useInvalidarInstituicoes();
  return useMutation({
    mutationFn: (corpo: CriarInstituicaoRequisicao) =>
      requisitar<InstituicaoResposta>('/admin/instituicoes', { metodo: 'POST', corpo }),
    onSuccess: invalidar,
  });
}

/** `PATCH /admin/instituicoes/{id}` */
export function useAlterarInstituicao() {
  const invalidar = useInvalidarInstituicoes();
  return useMutation({
    mutationFn: ({ id, ...corpo }: AlterarInstituicaoRequisicao & { id: string }) =>
      requisitar<InstituicaoResposta>(`/admin/instituicoes/${encodeURIComponent(id)}`, {
        metodo: 'PATCH',
        corpo,
      }),
    onSuccess: invalidar,
  });
}

/** `GET /admin/categorias` */
export function useAdminCategorias() {
  return useQuery({
    queryKey: chavesAdmin.categorias,
    queryFn: () => requisitar<CategoriaResposta[]>('/admin/categorias'),
  });
}

function useInvalidarCategorias() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: chavesAdmin.categorias }),
      queryClient.invalidateQueries({ queryKey: chaves.categorias }),
      queryClient.invalidateQueries({ queryKey: chavesAdmin.regras }),
    ]);
}

/** `POST /admin/categorias` */
export function useCriarCategoria() {
  const invalidar = useInvalidarCategorias();
  return useMutation({
    mutationFn: (corpo: CriarCategoriaRequisicao) =>
      requisitar<CategoriaResposta>('/admin/categorias', { metodo: 'POST', corpo }),
    onSuccess: invalidar,
  });
}

/** `PATCH /admin/categorias/{id}` */
export function useAlterarCategoria() {
  const invalidar = useInvalidarCategorias();
  return useMutation({
    mutationFn: ({ id, ...corpo }: AlterarCategoriaRequisicao & { id: string }) =>
      requisitar<CategoriaResposta>(`/admin/categorias/${encodeURIComponent(id)}`, {
        metodo: 'PATCH',
        corpo,
      }),
    onSuccess: invalidar,
  });
}

/** `GET /admin/regras-categorizacao`, pela `ordem`. */
export function useRegrasCategorizacao() {
  return useQuery({
    queryKey: chavesAdmin.regras,
    queryFn: () => requisitar<RegraCategorizacaoResposta[]>('/admin/regras-categorizacao'),
  });
}

/** `POST /admin/regras-categorizacao`. Não recategoriza transações já importadas (R7). */
export function useCriarRegra() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (corpo: CriarRegraCategorizacaoRequisicao) =>
      requisitar<RegraCategorizacaoResposta>('/admin/regras-categorizacao', {
        metodo: 'POST',
        corpo,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chavesAdmin.regras }),
  });
}

/** `DELETE /admin/regras-categorizacao/{id}` */
export function useExcluirRegra() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      requisitar<void>(`/admin/regras-categorizacao/${encodeURIComponent(id)}`, {
        metodo: 'DELETE',
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chavesAdmin.regras }),
  });
}

/** `GET /admin/usuarios`, paginado e sem dado financeiro. */
export function useAdminUsuarios(consulta: ConsultaUsuariosAdmin = {}) {
  return useQuery({
    queryKey: [...chavesAdmin.usuarios, consulta],
    queryFn: () =>
      requisitar<Paginado<UsuarioAdminResposta>>('/admin/usuarios', {
        consulta: { pagina: consulta.pagina, tamanho: consulta.tamanho },
      }),
    placeholderData: keepPreviousData,
  });
}

/** `PATCH /admin/usuarios/{id}`: bloqueia, desbloqueia ou muda o plano do espaço do usuário. */
export function useAlterarUsuario() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...corpo }: AlterarUsuarioAdminRequisicao & { id: string }) =>
      requisitar<UsuarioAdminResposta>(`/admin/usuarios/${encodeURIComponent(id)}`, {
        metodo: 'PATCH',
        corpo,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: chavesAdmin.usuarios }),
  });
}

/** `GET /admin/metricas`: só contagens (R13). */
export function useMetricas() {
  return useQuery({
    queryKey: chavesAdmin.metricas,
    queryFn: () => requisitar<MetricasResposta>('/admin/metricas'),
  });
}
